package com.storyai.backend.workflow.handler;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.storyai.backend.ai.story.BookTranslation;
import com.storyai.backend.ai.story.NarrationSegment;
import com.storyai.backend.ai.story.StoryGenerator;
import com.storyai.backend.domain.bookpage.BookPage;
import com.storyai.backend.domain.videojob.AgeGroup;
import com.storyai.backend.domain.videojob.VideoJob;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/**
 * 한글·영어 책(KO_EN)의 페이지를 영어로 옮겨 BookPage에 채운다(인쇄 본문 textEn + 낭독 조각 narrationJsonEn + 영어 제목).
 *
 * 영어는 고객이 고른 옵션이므로 "조용히 한글만" 내보내지 않는다: 시간 예산 안에서 다시 시도하고,
 * 그래도 안 되면 예외를 던져 단계를 실패로 만든다(고객 화면에 사유가 보이고, 결제된 주문은 자동 재개가 다시 시도한다).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class BookTranslationService {

    /** 고객에게 그대로 보이는 실패 사유. */
    static final String FAILURE_MESSAGE = "영어 번역을 완성하지 못했어요. 잠시 후 다시 시도해 주세요.";
    /** 전체 번역을 처음부터 다시 해 보는 횟수(시간 예산이 남아 있을 때만). */
    private static final int WHOLE_ATTEMPTS = 2;

    private final StoryGenerator storyGenerator;
    private final ObjectMapper objectMapper;

    /**
     * 영어 번역에 쓸 수 있는 최대 시간(초). AI 호출은 한 번에 최대 2~3분씩 여러 번 재시도될 수 있어
     * 상한이 없으면 단계가 멈춘 것처럼 보이고 자동 재개(stall-minutes, 기본 15분)와 겹칠 수 있다.
     */
    @Value("${storyai.book.translate-budget-seconds:180}")
    private int translateBudgetSeconds = 180;

    /** 이 페이지들 중 영어 본문이 빠진 것이 있는지. */
    public static boolean missingEnglish(List<BookPage> pages) {
        for (BookPage p : pages) {
            if (p.getTextEn() == null || p.getTextEn().isBlank()) {
                return true;
            }
        }
        return false;
    }

    /**
     * 모든 페이지에 영어를 채우고 job에 영어 제목을 넣는다(저장은 호출부가 한다).
     * @throws IllegalStateException 번역을 끝내지 못했을 때(메시지는 고객에게 보여도 되는 문구)
     */
    public void translateInto(VideoJob job, List<BookPage> pages) {
        if (pages.isEmpty()) {
            return;
        }
        List<List<NarrationSegment>> segments = new ArrayList<>();
        List<List<String>> korean = new ArrayList<>();
        for (BookPage p : pages) {
            List<NarrationSegment> segs = segmentsOf(p);
            segments.add(segs);
            korean.add(segs.stream().map(NarrationSegment::text).toList());
        }

        if (!storyGenerator.isAvailable()) {
            // AI 키가 없는 개발·테스트 환경: 한국어 본문도 더미이므로 영어도 자리표시 문구로 채워 흐름만 유지한다.
            for (int i = 0; i < pages.size(); i++) {
                pages.get(i).setTextEn("English text for page %d of %d.".formatted(i + 1, pages.size()));
                pages.get(i).setNarrationJsonEn(null);
            }
            job.setGeneratedTitleEn("Storybook");
            return;
        }
        if (korean.stream().anyMatch(List::isEmpty)) {
            log.warn("영어 번역 불가: 본문이 빈 페이지가 있음 (job {})", job.getId());
            throw new IllegalStateException(FAILURE_MESSAGE);
        }

        BookTranslation t = translateWithinBudget(job, korean);
        for (int i = 0; i < pages.size(); i++) {
            BookPage page = pages.get(i);
            List<String> en = t.pages().get(i);
            page.setTextEn(t.text(i));
            page.setNarrationJsonEn(englishSegmentsJson(segments.get(i), en, page.getPageNumber()));
        }
        job.setGeneratedTitleEn(t.titleEn());
    }

    /** 번역은 별도 스레드에서 돌리고 시간 예산만큼만 기다린다(호출 스레드의 트랜잭션·엔티티는 건드리지 않음). */
    private BookTranslation translateWithinBudget(VideoJob job, List<List<String>> korean) {
        String title = job.getGeneratedTitle();
        AgeGroup age = job.getAgeGroup();
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(Math.max(1, translateBudgetSeconds));
        String lastError = "알 수 없음";

        for (int attempt = 1; attempt <= WHOLE_ATTEMPTS; attempt++) {
            long remaining = deadline - System.nanoTime();
            if (remaining <= 0) {
                break;
            }
            FutureTask<BookTranslation> task =
                    new FutureTask<>(() -> storyGenerator.translatePages(korean, title, age));
            Thread worker = new Thread(task, "book-translate-" + job.getId());
            worker.setDaemon(true);
            worker.start();
            try {
                BookTranslation t = task.get(remaining, TimeUnit.NANOSECONDS);
                if (t != null && t.pages() != null && t.pages().size() == korean.size()
                        && t.titleEn() != null && !t.titleEn().isBlank()
                        && t.pages().stream().noneMatch(p -> p == null || p.isEmpty()
                        || p.stream().anyMatch(s -> s == null || s.isBlank()))) {
                    return t;
                }
                lastError = "결과 개수 불일치";
            } catch (TimeoutException e) {
                task.cancel(true); // 진행 중인 AI 호출을 인터럽트해 남은 재시도를 멈춘다
                lastError = "시간 초과(" + translateBudgetSeconds + "초)";
            } catch (InterruptedException e) {
                task.cancel(true);
                Thread.currentThread().interrupt();
                lastError = "중단됨";
                break;
            } catch (ExecutionException e) {
                Throwable cause = e.getCause() != null ? e.getCause() : e;
                lastError = String.valueOf(cause.getMessage());
            }
            log.warn("영어 번역 실패 (job {}, 시도 {}/{}): {}", job.getId(), attempt, WHOLE_ATTEMPTS, lastError);
        }
        log.error("영어 번역 최종 실패 (job {}): {}", job.getId(), lastError);
        throw new IllegalStateException(FAILURE_MESSAGE);
    }

    /** 페이지의 한국어 낭독 조각. narrationJson이 없거나 깨졌으면 본문 전체를 서술 1개로 본다. */
    List<NarrationSegment> segmentsOf(BookPage page) {
        String json = page.getNarrationJson();
        if (json != null && !json.isBlank()) {
            try {
                List<NarrationSegment> segs = objectMapper.readValue(json, new TypeReference<>() {
                });
                List<NarrationSegment> usable = segs == null ? List.of() : segs.stream()
                        .filter(s -> s != null && s.text() != null && !s.text().isBlank()).toList();
                if (!usable.isEmpty()) {
                    return usable;
                }
            } catch (Exception e) {
                log.warn("narrationJson 파싱 실패(page {}): {}", page.getPageNumber(), e.getMessage());
            }
        }
        String text = page.getText();
        if (text == null || text.isBlank()) {
            return List.of();
        }
        return List.of(new NarrationSegment("narration", "", "narrator", text.strip()));
    }

    /**
     * 한국어 조각의 역할·화자·목소리는 그대로 두고 문구만 영어로 바꾼 낭독 JSON.
     * 조각 수가 맞지 않으면(모델이 합쳐 버림) null → 영어 낭독은 그 페이지를 내레이터 한 목소리로 읽는다.
     */
    private String englishSegmentsJson(List<NarrationSegment> korean, List<String> english, int pageNumber) {
        if (korean.size() != english.size()) {
            return null;
        }
        List<NarrationSegment> out = new ArrayList<>(korean.size());
        for (int i = 0; i < korean.size(); i++) {
            NarrationSegment k = korean.get(i);
            out.add(new NarrationSegment(k.role(), k.speaker(), k.voice(), english.get(i)));
        }
        try {
            return objectMapper.writeValueAsString(out);
        } catch (Exception e) {
            log.warn("페이지 {} 영어 낭독 조각 직렬화 실패: {}", pageNumber, e.getMessage());
            return null;
        }
    }
}
