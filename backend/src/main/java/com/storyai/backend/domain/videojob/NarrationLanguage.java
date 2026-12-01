package com.storyai.backend.domain.videojob;

import java.util.List;

/**
 * 읽어주는 영상(낭독)의 언어. 한글·영어 책(KO_EN)을 고른 고객만 EN/BOTH를 선택할 수 있다.
 * - KO  : 한국어(기본)
 * - EN  : 영어만
 * - BOTH: 페이지마다 한국어로 읽은 뒤 같은 그림 위에서 영어로 한 번 더 읽는다.
 */
public enum NarrationLanguage {
    KO, EN, BOTH;

    /** 한 페이지에서 읽을 순서. 각 항목이 true면 영어, false면 한국어로 한 번 읽는다. */
    public List<Boolean> englishPasses() {
        return switch (this) {
            case KO -> List.of(false);
            case EN -> List.of(true);
            case BOTH -> List.of(false, true);
        };
    }

    /** 요청 문자열을 해석한다. 비어 있으면 KO, 모르는 값이면 IllegalArgumentException(→ 400). */
    public static NarrationLanguage parse(String raw) {
        if (raw == null || raw.isBlank()) {
            return KO;
        }
        try {
            return valueOf(raw.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("낭독 언어는 KO, EN, BOTH 중 하나여야 합니다.");
        }
    }
}
