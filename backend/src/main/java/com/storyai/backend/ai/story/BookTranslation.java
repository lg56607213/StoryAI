package com.storyai.backend.ai.story;

import java.util.List;

/**
 * 책 한 권의 영어 번역 결과(한글·영어 마주보기 책용).
 * - titleEn: 영어 제목(없으면 빈 문자열)
 * - pages: 한국어 페이지와 개수·순서가 정확히 같은 영어 문구
 */
public record BookTranslation(String titleEn, List<String> pages) {
}
