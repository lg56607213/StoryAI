package com.storyai.backend.identity;

import com.fasterxml.jackson.databind.JsonNode;

/** 포트원(아임포트) V1 REST 호출. 시험에서는 흉내 낸 것으로 바꿔 끼운다. */
public interface PortOneApi {

    /** GET /certifications/{imp_uid} 의 response 부분. 실패하면 IllegalStateException. */
    JsonNode certification(String impUid);
}
