package com.storyai.backend.workflow.handler;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.storyai.backend.ai.story.BookPageDraft;
import com.storyai.backend.ai.story.BookTranslation;
import com.storyai.backend.ai.story.StoryGenerator;
import com.storyai.backend.domain.bookpage.BookPage;
import com.storyai.backend.domain.bookpage.BookPageRepository;
import com.storyai.backend.domain.videojob.OutputType;
import com.storyai.backend.domain.videojob.VideoJob;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** 페이지 구성 단계의 영어 번역: 성공 시 저장, 실패·시간 초과 시 책 제작은 계속(한글 단독). */
class PagePlanningTranslationTest {

    private final BookPageRepository repo = mock(BookPageRepository.class);
    private final StoryGenerator generator = mock(StoryGenerator.class);

    private PagePlanningStepHandler handler(int budgetSeconds) {
        when(repo.findByVideoJobIdOrderByPageNumberAsc(any())).thenReturn(List.of());
        when(generator.isAvailable()).thenReturn(true);
        when(generator.pages(any(), any(), any(), any(), any(), anyInt())).thenReturn(List.of(
                new BookPageDraft("소영이가 웃었어요.", "scene 1", "everyday"),
                new BookPageDraft("콩이가 멍멍 짖었어요.", "scene 2", "costume")));
        PagePlanningStepHandler h = new PagePlanningStepHandler(repo, generator, new ObjectMapper());
        ReflectionTestUtils.setField(h, "translateBudgetSeconds", budgetSeconds);
        return h;
    }

    private VideoJob job() {
        return VideoJob.builder().id(7L).outputType(OutputType.BOOK).theme("숲").protagonistDescription("소영")
                .bookPages(2).generatedTitle("소영이와 콩이").generatedTitleEn("Old Title").build();
    }

    private List<BookPage> saved() {
        ArgumentCaptor<BookPage> cap = ArgumentCaptor.forClass(BookPage.class);
        verify(repo, times(2)).save(cap.capture());
        return cap.getAllValues();
    }

    @Test
    void storesEnglishTextAndTitleWhenTranslationSucceeds() {
        PagePlanningStepHandler h = handler(30);
        when(generator.translatePages(any(), any(), any())).thenReturn(
                new BookTranslation("Soyoung and Kongi", List.of("Soyoung smiled.", "Kongi barked, woof woof.")));
        VideoJob job = job();

        h.execute(job);

        assertThat(saved()).extracting(BookPage::getTextEn)
                .containsExactly("Soyoung smiled.", "Kongi barked, woof woof.");
        assertThat(job.getGeneratedTitleEn()).isEqualTo("Soyoung and Kongi");
    }

    @Test
    void keepsGoingKoreanOnlyWhenTranslationFailsOrCountMismatches() {
        PagePlanningStepHandler h = handler(30);
        when(generator.translatePages(any(), any(), any())).thenThrow(new IllegalStateException("boom"));
        VideoJob job = job();

        h.execute(job);

        List<BookPage> pages = saved();
        assertThat(pages).extracting(BookPage::getTextEn).containsOnlyNulls();
        assertThat(pages).extracting(BookPage::getText).containsExactly("소영이가 웃었어요.", "콩이가 멍멍 짖었어요.");
        assertThat(job.getGeneratedTitleEn()).isNull(); // 옛 영어 제목도 남기지 않는다
    }

    @Test
    void givesUpAfterTheTimeBudgetAndInterruptsTheTranslation() throws Exception {
        PagePlanningStepHandler h = handler(1);
        AtomicBoolean interrupted = new AtomicBoolean();
        CountDownLatch done = new CountDownLatch(1);
        when(generator.translatePages(any(), any(), any())).thenAnswer(inv -> {
            try {
                Thread.sleep(60_000); // 멈춰 버린 AI 호출
            } catch (InterruptedException e) {
                interrupted.set(true);
            } finally {
                done.countDown();
            }
            throw new IllegalStateException("interrupted");
        });
        VideoJob job = job();

        long t0 = System.nanoTime();
        h.execute(job);
        long ms = (System.nanoTime() - t0) / 1_000_000;

        assertThat(ms).isLessThan(10_000);
        assertThat(saved()).extracting(BookPage::getTextEn).containsOnlyNulls();
        assertThat(job.getGeneratedTitleEn()).isNull();
        assertThat(done.await(5, TimeUnit.SECONDS)).isTrue();
        assertThat(interrupted).isTrue();
    }
}
