package com.storyai.backend.ai.story;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.storyai.backend.ai.GeminiClient;
import com.storyai.backend.domain.videojob.AgeGroup;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 실제 Gemini로 24페이지 한 권을 번역해 보는 수동 점검용 테스트(비용 발생 — 평소에는 건너뛴다).
 * 실행: STORYAI_LIVE_TRANSLATE=1, GEMINI_API_KEY 환경변수를 주고 이 테스트만 돌린다.
 */
@EnabledIfEnvironmentVariable(named = "STORYAI_LIVE_TRANSLATE", matches = "1")
class LiveTranslationTest {

    private static final String TITLE = "소영이와 콩이의 달빛 숲 모험";

    private static final List<String> KO = List.of(
            "아침 햇살이 반짝반짝 창문으로 들어왔어요. 소영이가 눈을 비비며 일어났어요. \"콩이야, 잘 잤어?\"",
            "강아지 콩이가 꼬리를 살랑살랑 흔들었어요. \"멍멍! 오늘은 뭐 하고 놀까?\" 소영이는 까르르 웃었어요.",
            "그때 창밖에서 작은 부엉이 토리가 날아왔어요. \"부우, 부우! 달빛 숲에 별이 떨어졌어.\"",
            "\"별이 떨어졌다고?\" 소영이의 눈이 동그래졌어요. 가슴이 두근두근 뛰었어요.",
            "소영이는 노란 망토를 두르고 반짝이는 장화를 신었어요. \"좋아, 우리가 찾아 주자!\"",
            "콩이가 앞장서서 폴짝폴짝 뛰었어요. 숲길에는 이슬이 송알송알 맺혀 있었어요.",
            "커다란 나무 앞에서 길이 두 갈래로 나뉘었어요. 소영이는 조금 무서워서 콩이를 꼭 안았어요.",
            "\"괜찮아, 내가 냄새를 맡아 볼게.\" 콩이가 킁킁 냄새를 맡더니 왼쪽 길로 달려갔어요.",
            "졸졸졸 흐르는 시냇물이 나타났어요. 돌다리가 미끌미끌해서 소영이는 발을 멈췄어요.",
            "\"내 등을 잡아!\" 토리가 날개를 펴 주었어요. 소영이는 용기를 내어 한 발, 또 한 발 건넜어요.",
            "시냇물을 건너자 소영이가 두 팔을 번쩍 들었어요. \"해냈다!\" 콩이도 멍멍 짖으며 기뻐했어요.",
            "갑자기 하늘이 어두워지고 바람이 휭휭 불었어요. 소영이의 망토가 펄럭펄럭 날렸어요.",
            "\"무서워...\" 소영이가 작게 말했어요. 콩이가 소영이의 손을 따뜻하게 핥아 주었어요.",
            "토리가 말했어요. \"저기 봐, 저 바위 뒤에서 빛이 나!\" 셋은 살금살금 다가갔어요.",
            "바위 뒤에는 작은 별이 훌쩍훌쩍 울고 있었어요. \"집에 가고 싶어. 하늘이 너무 멀어.\"",
            "소영이는 별 옆에 쪼그려 앉았어요. \"울지 마. 우리가 도와줄게.\" 별이 반짝 하고 고개를 들었어요.",
            "\"어떻게 하늘까지 올려 주지?\" 소영이는 곰곰이 생각했어요. 콩이도 고개를 갸웃했어요.",
            "\"그렇지! 제일 높은 언덕으로 가자!\" 소영이가 별을 두 손에 살며시 담았어요.",
            "언덕길은 가파르고 힘들었어요. 소영이는 숨이 찼지만 별을 꼭 안고 멈추지 않았어요.",
            "콩이가 뒤에서 소영이를 밀어 주었어요. \"영차, 영차! 조금만 더!\" 토리도 하늘에서 길을 비춰 주었어요.",
            "드디어 언덕 꼭대기에 올랐어요. 달님이 환하게 웃으며 세 친구를 내려다보았어요.",
            "소영이가 발끝으로 서서 두 손을 높이 들었어요. \"하나, 둘, 셋!\" 별이 슝 하고 하늘로 날아올랐어요.",
            "\"고마워, 소영아! 고마워, 콩이야!\" 별이 하늘에서 반짝반짝 인사했어요. 소영이의 마음이 따뜻해졌어요.",
            "집으로 돌아온 소영이는 콩이를 꼭 안고 창밖을 보았어요. \"잘 자, 작은 별아.\" 별이 윙크하듯 반짝였어요.");

    /** "대사"와 그 사이 서술을 조각으로 나눈다. */
    private static List<String> splitParts(String page) {
        List<String> parts = new ArrayList<>();
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\"[^\"]*\"|[^\"]+").matcher(page);
        while (m.find()) {
            String s = m.group().strip();
            if (!s.isEmpty()) {
                parts.add(s);
            }
        }
        return parts;
    }

    @Test
    void translatesARealBookWithGemini() {
        String key = System.getenv("GEMINI_API_KEY");
        assertThat(key).as("GEMINI_API_KEY").isNotBlank();
        String model = System.getenv().getOrDefault("GEMINI_TEXT_MODEL", "gemini-flash-latest");

        List<Long> callMillis = new ArrayList<>();
        GeminiClient client = new GeminiClient(key, model, "unused", "unused", new ObjectMapper()) {
            @Override
            public JsonNode generateJson(String prompt) {
                long t0 = System.nanoTime();
                try {
                    return super.generateJson(prompt);
                } finally {
                    callMillis.add((System.nanoTime() - t0) / 1_000_000);
                }
            }
        };

        long t0 = System.nanoTime();
        // 실제 책처럼 서술/대사 조각으로 나눠 넘긴다(따옴표 기준).
        List<List<String>> parts = KO.stream().map(LiveTranslationTest::splitParts).toList();
        BookTranslation t = new GeminiStoryGenerator(client).translatePages(parts, TITLE, AgeGroup.AGE_5_6);
        long totalMs = (System.nanoTime() - t0) / 1_000_000;

        StringBuilder out = new StringBuilder();
        out.append("LIVE model=").append(model).append(" totalMs=").append(totalMs)
                .append(" llmCalls=").append(callMillis.size()).append(" callMs=").append(callMillis).append('\n');
        out.append("LIVE title: ").append(t.titleEn()).append('\n');
        for (int i = 0; i < t.pages().size(); i++) {
            out.append("LIVE p").append(i + 1).append(" [").append(t.pages().get(i).size()).append('/')
                    .append(parts.get(i).size()).append(" parts]: ").append(t.text(i)).append('\n');
        }
        long nonAscii = t.pages().stream().flatMap(List::stream).flatMapToInt(String::chars)
                .filter(c -> c > 126).count();
        out.append("LIVE nonAsciiChars=").append(nonAscii).append('\n');
        System.out.print(out);

        assertThat(t.pages()).hasSize(KO.size());
        assertThat(t.titleEn()).isNotBlank();
        assertThat(callMillis).as("두 묶음이 각각 한 번에 검증을 통과").hasSize(2);
    }
}
