package com.storyai.backend.workflow.handler;

import com.storyai.backend.workflow.handler.BookLayout.Kind;
import com.storyai.backend.workflow.handler.BookLayout.Slot;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class BookLayoutTest {

    @Test
    void bilingualWithoutDedicationStartsKoreanOnPage2() {
        List<Slot> plan = BookLayout.plan(false, 24, true);

        assertThat(plan).hasSize(1 + 48);
        assertThat(plan.get(0).kind()).isEqualTo(Kind.COVER);
        assertThat(plan.get(1)).isEqualTo(new Slot(Kind.STORY_KO, 0, 1));
        assertThat(plan.get(2)).isEqualTo(new Slot(Kind.STORY_EN, 0, 2));
        assertThat(plan.get(48)).isEqualTo(new Slot(Kind.STORY_EN, 23, 48));
        assertKoreanLeftEnglishRight(plan);
    }

    @Test
    void bilingualWithDedicationInsertsTitlePageSoKoreanStartsOnPage4() {
        List<Slot> plan = BookLayout.plan(true, 36, true);

        assertThat(plan).hasSize(3 + 72);
        assertThat(plan.subList(0, 3)).extracting(Slot::kind)
                .containsExactly(Kind.COVER, Kind.DEDICATION, Kind.TITLE);
        assertThat(plan.get(3)).isEqualTo(new Slot(Kind.STORY_KO, 0, 1)); // PDF 4쪽
        assertThat(plan.get(4)).isEqualTo(new Slot(Kind.STORY_EN, 0, 2)); // PDF 5쪽
        assertKoreanLeftEnglishRight(plan);
    }

    @Test
    void everyStoryPageAppearsOnceInEachLanguageInOrder() {
        for (boolean dedication : new boolean[]{false, true}) {
            for (int n : new int[]{1, 4, 24, 36}) {
                List<Slot> plan = BookLayout.plan(dedication, n, true);
                assertThat(plan.stream().filter(s -> s.kind() == Kind.STORY_KO).map(Slot::storyIndex))
                        .containsExactlyElementsOf(java.util.stream.IntStream.range(0, n).boxed().toList());
                assertThat(plan.stream().filter(s -> s.kind() == Kind.STORY_EN).map(Slot::storyIndex))
                        .containsExactlyElementsOf(java.util.stream.IntStream.range(0, n).boxed().toList());
                assertKoreanLeftEnglishRight(plan);
            }
        }
    }

    @Test
    void koreanOnlyLayoutIsUnchanged() {
        assertThat(BookLayout.plan(false, 3, false)).containsExactly(
                new Slot(Kind.COVER, -1, 0),
                new Slot(Kind.STORY_KO, 0, 1),
                new Slot(Kind.STORY_KO, 1, 2),
                new Slot(Kind.STORY_KO, 2, 3));
        assertThat(BookLayout.plan(true, 2, false)).extracting(Slot::kind)
                .containsExactly(Kind.COVER, Kind.DEDICATION, Kind.STORY_KO, Kind.STORY_KO);
    }

    @Test
    void interiorCountAndSpineUseRealPageCount() {
        assertThat(BookLayout.interiorPageCount(false, 24, false)).isEqualTo(24);
        assertThat(BookLayout.interiorPageCount(false, 24, true)).isEqualTo(48);
        assertThat(BookLayout.interiorPageCount(true, 24, true)).isEqualTo(50);
        assertThat(BookLayout.interiorPageCount(true, 36, true)).isEqualTo(74);

        assertThat(BookLayout.spineMm(24)).isEqualTo(7f);    // 예전 24페이지 책과 동일
        assertThat(BookLayout.spineMm(48)).isEqualTo(10f);
        assertThat(BookLayout.spineMm(72)).isEqualTo(13f);
        assertThat(BookLayout.spineMm(4)).isEqualTo(6f);     // 최소 두께
    }

    @Test
    void leftPagesAreEvenAfterTheCover() {
        assertThat(BookLayout.isLeftPage(1)).isFalse();
        assertThat(BookLayout.isLeftPage(2)).isTrue();
        assertThat(BookLayout.isLeftPage(3)).isFalse();
    }

    /** 한글은 항상 왼쪽(짝수 쪽), 영어는 바로 다음 오른쪽(홀수 쪽)이고 같은 이야기 페이지여야 한다. */
    private void assertKoreanLeftEnglishRight(List<Slot> plan) {
        for (int k = 0; k < plan.size(); k++) {
            Slot s = plan.get(k);
            int pdfPage = k + 1;
            if (s.kind() == Kind.STORY_KO) {
                assertThat(BookLayout.isLeftPage(pdfPage)).as("한글은 왼쪽: PDF %d쪽", pdfPage).isTrue();
                Slot next = plan.get(k + 1);
                assertThat(next.kind()).isEqualTo(Kind.STORY_EN);
                assertThat(next.storyIndex()).isEqualTo(s.storyIndex());
                assertThat(next.printedNumber()).isEqualTo(s.printedNumber() + 1);
            } else if (s.kind() == Kind.STORY_EN) {
                assertThat(BookLayout.isLeftPage(pdfPage)).as("영어는 오른쪽: PDF %d쪽", pdfPage).isFalse();
            }
        }
    }
}
