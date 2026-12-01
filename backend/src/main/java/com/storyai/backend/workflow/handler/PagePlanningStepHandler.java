package com.storyai.backend.workflow.handler;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.storyai.backend.ai.story.BookPageDraft;
import com.storyai.backend.ai.story.StoryGenerator;
import com.storyai.backend.ai.story.StoryOutline;
import com.storyai.backend.domain.bookpage.BookPage;
import com.storyai.backend.domain.bookpage.BookPageRepository;
import com.storyai.backend.domain.videojob.VideoJob;
import com.storyai.backend.domain.videojob.WorkflowStep;
import com.storyai.backend.workflow.WorkflowStepHandler;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.stream.IntStream;

@Slf4j
@Component
@RequiredArgsConstructor
public class PagePlanningStepHandler implements WorkflowStepHandler {

    private static final int DEFAULT_PAGES = 24;

    private final BookPageRepository bookPageRepository;
    private final StoryGenerator storyGenerator;
    private final ObjectMapper objectMapper;
    private final BookTranslationService bookTranslationService;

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
        List<BookPage> built = new java.util.ArrayList<>(pages);
        for (int i = 0; i < pages; i++) {
            BookPageDraft d = drafts.get(i);
            built.add(BookPage.builder()
                    .videoJob(job)
                    .pageNumber(i + 1)
                    .text(d.text())
                    .sceneDescription(d.scene())
                    .outfit(d.outfit())
                    .narrationJson(serializeSegments(d, i + 1))
                    .build());
        }

        // 영어는 고객이 고른 옵션(한글·영어 책)일 때만 번역한다. 고르지 않았으면 번역 호출 없이 예전과 똑같은 책.
        // 고른 책에서 번역이 끝내 실패하면 한글만 내보내지 않고 이 단계를 실패시킨다(예외 → 고객 화면에 사유 표시).
        if (job.isBilingualBook()) {
            bookTranslationService.translateInto(job, built);
        } else {
            job.setGeneratedTitleEn(null);
        }
        bookPageRepository.saveAll(built);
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
