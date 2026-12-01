package com.storyai.backend.ai.story;

import java.util.List;

/**
 * 책 한 권의 영어 번역 결과(한글·영어 마주보기 책용).
 * - titleEn: 영어 제목
 * - pages  : 한국어 페이지와 개수·순서가 같은 영어 페이지. 각 페이지는 낭독 조각(서술/대사)별 영어 문구 목록으로,
 *            조각 수가 한국어와 같거나(조각별 목소리 유지 가능), 모델이 조각을 합쳐 버린 경우 1개(통짜)다.
 */
public record BookTranslation(String titleEn, List<List<String>> pages) {

    /** i번째 페이지의 인쇄용 영어 본문(조각을 공백으로 이어 붙인 것). */
    public String text(int i) {
        return String.join(" ", pages.get(i));
    }
}
