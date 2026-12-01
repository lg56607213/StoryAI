package com.storyai.backend.workflow.handler;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.storyai.backend.ai.story.BookPageDraft;
import com.storyai.backend.ai.story.BookTranslation;
import com.storyai.backend.ai.story.StoryGenerator;
import com.storyai.backend.ai.story.StoryOutline;
import com.storyai.backend.domain.bookpage.BookPage;
import com.storyai.backend.domain.bookpage.BookPageRepository;
import com.storyai.backend.domain.videojob.AgeGroup;
import com.storyai.backend.domain.videojob.VideoJob;
import com.storyai.backend.domain.videojob.WorkflowStep;
import com.storyai.backend.workflow.WorkflowStepHandler;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.stream.IntStream;

@Slf4j
@Component
@RequiredArgsConstructor
public class PagePlanningStepHandler implements WorkflowStepHandler {

    private static final int DEFAULT_PAGES = 24;

    private final BookPageRepository bookPageRepository;
    private final StoryGenerator storyGenerator;
    private final ObjectMapper objectMapper;

    /**
     * 영어 번역에 쓸 수 있는 최대 시간(초). 넘으면 번역을 포기하고 한글 단독 책으로 진행한다.
     * AI 호출은 한 번에 최대 2~3분씩 여러 번 재시도될 수 있어(최악의 경우 수십 분), 상한이 없으면
     * 이 단계가 멈춘 것처럼 보이고 자동 재개(stall-minutes, 기본 15분)와 겹칠 수 있다.
     */
    @org.springframework.beans.factory.annotation.Value("${storyai.book.translate-budget-seconds:180}")
    private int translateBudgetSeconds = 180;

    @Override
    public WorkflowStep getStep() {
        return WorkflowStep.PAGE_PLANNING;
    }

    @Override
    public void execute(VideoJob job) {
        int pages = job.getBookPages() != null ? job.getBookPages() : DEFAULT_PAGES;

        // 재시작 복구 등으로 이 단계가 다시 실행될 수 있다. 기존 페이지를 지워 중복 생성을 막는다.
        List<BookPage> existing = bookPageRepository.findByVideoJobIdOrderByPageNumberAsc(job.getId());
        if (!existing.isEmpty()) {
            log.info("페이지 재구성: 기존 {}페이지 삭제 후 다시 생성 (job {})", existing.size(), job.getId());
            bookPageRepository.deleteByVideoJobId(job.getId());
            bookPageRepository.flush();
        }

        List<BookPageDraft> drafts = generateDrafts(job, pages);
        // 한글·영어 마주보기 책: 한국어 문구를 한 번에 영어로 옮긴다. 실패하면 null → 한글 단독 책으로 조판.
        BookTranslation english = translate(job, drafts);
        // 영어 제목은 번역이 성공했을 때만 채운다(화면은 이 값으로 한글·영어 책인지 판단한다).
        job.setGeneratedTitleEn(english != null ? english.titleEn() : null);

        for (int i = 0; i < pages; i++) {
            BookPageDraft d = drafts.get(i);
            BookPage page = BookPage.builder()
                    .videoJob(job)
                    .pageNumber(i + 1)
                    .text(d.text())
                    .textEn(english != null ? english.pages().get(i) : null)
                    .sceneDescription(d.scene())
                    .outfit(d.outfit())
                    .narrationJson(serializeSegments(d, i + 1))
                    .build();
            bookPageRepository.save(page);
        }
    }

    /** 낭독 세그먼트를 JSON 문자열로 직렬화(없으면 null). 실패해도 페이지 저장은 계속된다. */
    private String serializeSegments(BookPageDraft d, int pageNumber) {
        if (d.segments() == null || d.segments().isEmpty()) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(d.segments());
        } catch (Exception e) {
            log.warn("페이지 {} 낭독 세그먼트 직렬화 실패: {}", pageNumber, e.getMessage());
            return null;
        }
    }

    /**
     * 페이지 문구 영어 번역. 번역은 부가 요소라 어떤 이유로 실패해도 책 제작을 멈추지 않는다:
     * 실패·개수 불일치면 null을 돌려주고, 그 책은 예전처럼 한글만으로 조판된다.
     * (이 단계가 다시 실행되면 페이지를 지우고 새로 만들므로 옛 번역이 남지 않는다.)
     */
    private BookTranslation translate(VideoJob job, List<BookPageDraft> drafts) {
        if (!storyGenerator.isAvailable()) {
            return null; // 더미 폴백(키 미설정·테스트) — 번역 없음
        }
        List<String> korean = drafts.stream().map(d -> d.text() == null ? "" : d.text()).toList();
        if (korean.stream().anyMatch(String::isBlank)) {
            log.warn("영어 번역 생략: 빈 페이지 문구가 있음 (job {})", job.getId());
            return null;
        }
        // 번역은 별도 스레드에서 돌리고 시간 예산만큼만 기다린다(이 스레드의 트랜잭션·엔티티는 건드리지 않음).
        String title = job.getGeneratedTitle();
        AgeGroup age = job.getAgeGroup();
        FutureTask<BookTranslation> task = new FutureTask<>(() -> storyGenerator.translatePages(korean, title, age));
        Thread worker = new Thread(task, "book-translate-" + job.getId());
        worker.setDaemon(true);
        worker.start();
        try {
            BookTranslation t = task.get(Math.max(1, translateBudgetSeconds), TimeUnit.SECONDS);
            if (t == null || t.pages() == null || t.pages().size() != korean.size()
                    || t.pages().stream().anyMatch(s -> s == null || s.isBlank())) {
                log.warn("영어 번역 결과 개수 불일치 → 한글 단독으로 진행 (job {})", job.getId());
                return null;
            }
            return t;
        } catch (TimeoutException e) {
            task.cancel(true); // 진행 중인 AI 호출을 인터럽트해 남은 재시도를 멈춘다
            log.warn("영어 번역 시간 초과({}초) → 한글 단독으로 진행 (job {})", translateBudgetSeconds, job.getId());
            return null;
        } catch (InterruptedException e) {
            task.cancel(true);
            Thread.currentThread().interrupt();
            return null;
        } catch (ExecutionException e) {
            Throwable cause = e.getCause() != null ? e.getCause() : e;
            log.warn("영어 번역 실패 → 한글 단독으로 진행 (job {}): {}", job.getId(), cause.getMessage());
            return null;
        }
    }

    private List<BookPageDraft> generateDrafts(VideoJob job, int pages) {
        if (storyGenerator.isAvailable()) {
            try {
                StoryOutline outline = new StoryOutline(job.getGeneratedTitle(), job.getSynopsis());
                return storyGenerator.pages(
                        job.getStoryTheme(), job.getTheme(), job.getProtagonistDescription(),
                        job.getAgeGroup(), outline, pages);
            } catch (Exception e) {
                log.warn("페이지 생성 실패, 더미로 폴백: {}", e.getMessage());
            }
        }
        // 폴백: 줄거리 기반 더미
        return IntStream.rangeClosed(1, pages)
                .mapToObj(i -> new BookPageDraft(
                        "%s (%d/%d)".formatted(job.getSynopsis(), i, pages),
                        "A gentle storybook scene featuring %s.".formatted(job.getProtagonistDescription()),
                        i <= 2 ? "everyday" : "costume"))
                .toList();
    }
}
