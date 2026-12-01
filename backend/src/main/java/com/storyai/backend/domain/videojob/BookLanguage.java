package com.storyai.backend.domain.videojob;

/**
 * 책의 언어 구성(고객 선택).
 * - KO   : 한글 단독(기본). 예전 책과 완전히 같다.
 * - KO_EN: 한글·영어 마주보기. 펼친 면의 왼쪽이 한글, 오른쪽이 영어라 본문 쪽수가 2배가 된다.
 */
public enum BookLanguage {
    KO, KO_EN
}
