package com.storyai.backend.workflow.handler;

import java.util.ArrayList;
import java.util.List;

/**
 * 내지 PDF의 페이지 순서(조판 계획)를 정하는 순수 함수 모음.
 *
 * 제본 규칙: PDF 1쪽(표지)은 혼자 놓이고, 그 뒤로 짝수 쪽은 펼친 면의 왼쪽, 홀수 쪽은 오른쪽이 된다.
 * 한글·영어 마주보기 책은 "왼쪽 = 한글, 오른쪽 = 영어"이므로 한글 페이지가 반드시 짝수 쪽에 와야 한다.
 *
 *   헌정 없음: 1 표지 | 2 한글① 3 영어① | 4 한글② 5 영어② | ...
 *   헌정 있음: 1 표지 | 2 헌정 3 속표지 | 4 한글① 5 영어① | ...   (속표지를 넣어 짝을 맞춘다)
 *
 * 영어가 없는 책(구버전·번역 실패)은 예전 그대로: 표지, (헌정), 한글 페이지들.
 */
public final class BookLayout {

    private BookLayout() {
    }

    public enum Kind { COVER, DEDICATION, TITLE, STORY_KO, STORY_EN }

    /**
     * PDF 한 쪽.
     * @param storyIndex    이야기 페이지 순번(0부터). 이야기 페이지가 아니면 -1.
     * @param printedNumber 페이지에 인쇄할 쪽 번호. 없으면 0.
     */
    public record Slot(Kind kind, int storyIndex, int printedNumber) {
    }

    /** PDF 쪽 순서. 목록의 k번째(0부터) 항목이 PDF (k+1)쪽이다. */
    public static List<Slot> plan(boolean dedication, int storyPages, boolean bilingual) {
        List<Slot> slots = new ArrayList<>();
        slots.add(new Slot(Kind.COVER, -1, 0));
        if (dedication) {
            slots.add(new Slot(Kind.DEDICATION, -1, 0));
            if (bilingual) {
                // 헌정(2쪽) 다음이 3쪽(오른쪽)이라, 속표지로 채워 첫 한글 페이지를 4쪽(왼쪽)에 놓는다.
                slots.add(new Slot(Kind.TITLE, -1, 0));
            }
        }
        for (int i = 0; i < storyPages; i++) {
            if (bilingual) {
                // 쪽 번호는 이야기 본문을 1부터 이어서 센다: 한글 = 홀수(2i+1), 영어 = 짝수(2i+2).
                slots.add(new Slot(Kind.STORY_KO, i, 2 * i + 1));
                slots.add(new Slot(Kind.STORY_EN, i, 2 * i + 2));
            } else {
                slots.add(new Slot(Kind.STORY_KO, i, i + 1));
            }
        }
        return slots;
    }

    /** 제본했을 때 이 PDF 쪽(1부터)이 펼친 면의 왼쪽인지. 표지(1쪽) 뒤로 짝수 쪽이 왼쪽. */
    public static boolean isLeftPage(int pdfPageNumber) {
        return pdfPageNumber > 1 && pdfPageNumber % 2 == 0;
    }

    /** 표지를 뺀 내지 쪽수(책등 두께 추정용). */
    public static int interiorPageCount(boolean dedication, int storyPages, boolean bilingual) {
        return plan(dedication, storyPages, bilingual).size() - 1;
    }

    /** 책등 두께(mm) 추정: 보드 2장(≈4mm) + 내지 두께(쪽수/2 장 × 0.25mm). 최소 6mm. */
    public static float spineMm(int interiorPages) {
        return Math.max(6f, 4f + (interiorPages / 2f) * 0.25f);
    }
}
