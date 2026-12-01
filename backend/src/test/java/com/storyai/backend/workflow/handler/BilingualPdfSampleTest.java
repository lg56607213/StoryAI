package com.storyai.backend.workflow.handler;

import com.storyai.backend.domain.bookpage.BookPage;
import com.storyai.backend.domain.bookpage.BookPageRepository;
import com.storyai.backend.domain.storycharacter.StoryCharacterRepository;
import com.storyai.backend.domain.videojob.BookLanguage;
import com.storyai.backend.domain.videojob.BookPhase;
import com.storyai.backend.domain.videojob.OutputType;
import com.storyai.backend.domain.videojob.VideoJob;
import com.storyai.backend.notify.EmailNotifier;
import com.storyai.backend.storage.StorageService;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Font;
import java.awt.GradientPaint;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 책 조판을 AI 호출 없이 실제 PDF 코드로 돌려 본다(손으로 쓴 견본 문구 + 로컬 그림).
 * - 기본(영어 미선택): 예전과 똑같은 한글 단독 책.
 * - "영어도 함께": 왼쪽 한글·오른쪽 영어, 두 쪽이 같은 그림·같은 자리의 글.
 * 쪽수·순서를 검증하고, 눈으로 확인할 PDF/PNG 견본을 남긴다.
 * 견본 위치: 환경변수 STORYAI_SAMPLES_DIR (없으면 backend/build/bilingual-samples).
 */
class BilingualPdfSampleTest {

    private static final String[] KO = {
            "아침 햇살이 반짝반짝 창문으로 들어왔어요. \"오늘은 숲으로 모험을 갈 거야!\" 소영이가 폴짝 일어났어요.",
            "숲길에서 작은 여우 코코가 꼬리를 살랑살랑 흔들었어요. \"나도 같이 가도 돼?\" 소영이는 활짝 웃으며 손을 내밀었어요.",
            "갑자기 길이 두 갈래로 나뉘었어요. 소영이는 조금 무서웠지만 코코의 손을 꼭 잡았어요. \"괜찮아, 우리 같이 가면 돼.\"",
            "둘은 나란히 앉아 반짝이는 별을 보았어요. \"오늘 정말 즐거웠어.\" 소영이의 마음이 따뜻해졌어요.",
    };
    private static final String[] EN = {
            "Morning sunshine twinkled through the window. \"Today I am going on an adventure in the forest!\" "
                    + "Soyoung hopped out of bed.",
            "On the forest path, a little fox named Coco swished her tail. \"Can I come with you?\" "
                    + "Soyoung smiled a big smile and held out her hand.",
            // 일부러 긴 문구(9~10세 분량 이상, 약 100단어) + 폰트에 없는 문장부호: 글자 자동 축소·정리 확인용. 글이 아래에 놓이는 쪽.
            "Suddenly the path split in two—one way was bright and wide, the other was dark and narrow… "
                    + "Soyoung felt a little scared, and her heart went thump, thump, thump. She looked at the tall trees, "
                    + "then at the tiny lights dancing far away. Coco squeezed her hand and whispered, "
                    + "“It’s okay. If we go together, we can do it.” Soyoung took a deep breath, nodded "
                    + "slowly, and took one brave step forward. Then she took another, and another, until the dark "
                    + "path did not feel so dark anymore. \"Look!\" said Coco. \"The fireflies are showing us the way!\"",
            // 조금 긴 문구(약 60단어). 글이 위에 놓이는 쪽.
            "They sat side by side on the soft grass and watched the twinkling stars come out, one by one. "
                    + "\"Today was so much fun,\" said Soyoung. Coco yawned a tiny yawn and rested her head on "
                    + "Soyoung's lap. \"Can we come back tomorrow?\" she asked. Soyoung nodded and smiled. "
                    + "She felt warm and happy inside, all the way down to her toes.",
    };

    private static Path outDir;
    private static byte[] illustrationA, illustrationB, photo;

    @BeforeAll
    static void prepare() throws Exception {
        String env = System.getenv("STORYAI_SAMPLES_DIR");
        outDir = (env != null && !env.isBlank()) ? Path.of(env) : Path.of("build", "bilingual-samples");
        Files.createDirectories(outDir);
        illustrationA = illustration("../frontend/public/sample-1.jpg", 0.22, new Color(150, 200, 235), new Color(250, 225, 170));
        illustrationB = illustration("../frontend/public/sample-2.jpg", 0.30, new Color(60, 70, 130), new Color(240, 170, 190));
        photo = jpeg(gradient(900, 700, new Color(200, 220, 240), new Color(240, 210, 200)));
    }

    @Test
    void a_bilingual_noDedication_koreanLeftEnglishRightSamePicture() throws Exception {
        byte[] pdf = render(job(BookLanguage.KO_EN, null, false, BookPhase.FULL, 4), pages(4, true), false);
        save("a-ko-en-no-dedication.pdf", pdf);
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            // 표지 + (한글, 영어) × 4
            assertThat(doc.getNumberOfPages()).isEqualTo(1 + 8);
            assertPageSize(doc, 185f, 255f);
            PDFRenderer r = new PDFRenderer(doc);
            png("a-p1-cover.png", r.renderImageWithDPI(0, 110));
            png("a-spread-p2-p3-text-bottom.png", spread(r, 1, 2));
            png("a-spread-p4-p5-text-top.png", spread(r, 3, 4));
            png("a-spread-p6-p7-long-english-bottom.png", spread(r, 5, 6));
            png("a-spread-p8-p9-long-english-top.png", spread(r, 7, 8));
            png("a-p7-english-long-bottom-full.png", r.renderImageWithDPI(6, 152));
            png("a-p9-english-long-top-full.png", r.renderImageWithDPI(8, 152));

            // 펼친 면의 두 쪽은 같은 그림: 글·음영이 없는 가운데 띠가 픽셀 단위로 같아야 한다.
            BufferedImage ko = r.renderImageWithDPI(1, 72), en = r.renderImageWithDPI(2, 72);
            int same = 0, total = 0;
            for (int y = ko.getHeight() * 30 / 100; y < ko.getHeight() * 45 / 100; y += 3) {
                for (int x = 10; x < ko.getWidth() - 10; x += 3) {
                    total++;
                    if (close(ko.getRGB(x, y), en.getRGB(x, y))) {
                        same++;
                    }
                }
            }
            assertThat(same).as("한글·영어 쪽의 그림이 같음").isGreaterThan(total * 98 / 100);
        }
    }

    @Test
    void b_bilingual_withDedication_titlePageKeepsKoreanOnTheLeft() throws Exception {
        byte[] pdf = render(job(BookLanguage.KO_EN, "사랑하는 소영이에게,\n네가 태어난 날부터 매일이 모험이었단다.", true,
                BookPhase.FULL, 4), pages(4, true), false);
        save("b-ko-en-with-dedication.pdf", pdf);
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            // 표지 + 헌정 + 속표지 + (한글, 영어) × 4
            assertThat(doc.getNumberOfPages()).isEqualTo(3 + 8);
            PDFRenderer r = new PDFRenderer(doc);
            png("b-spread-p2-p3-dedication-title.png", spread(r, 1, 2));
            png("b-spread-p4-p5.png", spread(r, 3, 4));
        }
    }

    @Test
    void c_bilingual_printVariant_hasBleedAndCropMarks() throws Exception {
        byte[] pdf = render(job(BookLanguage.KO_EN, null, false, BookPhase.FULL, 4), pages(4, true), true);
        save("c-ko-en-print-bleed.pdf", pdf);
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1 + 8);
            assertPageSize(doc, 195f, 265f); // 사방 5mm 재단여백
            PDFRenderer r = new PDFRenderer(doc);
            BufferedImage en = r.renderImageWithDPI(2, 152);
            png("c-p3-english-print.png", en);
            png("c-spread-p2-p3-print.png", spread(r, 1, 2));
            // 영어 쪽도 그림이 재단여백 끝까지 채워져야 한다(빈 종이색·흰 여백 금지). 재단선 표식을 피해 변 가운데를 본다.
            Color edge = new Color(en.getRGB(4, en.getHeight() / 2));
            assertThat(edge.getRed() > 245 && edge.getGreen() > 240 && edge.getBlue() > 230)
                    .as("재단여백이 빈 종이색이 아님: %s", edge).isFalse();
        }
    }

    @Test
    void d_default_isTheOldKoreanOnlyBook() throws Exception {
        // 영어를 고르지 않은 책(옛 주문의 null 포함): 페이지에 영어 문구가 있더라도 한글 단독, 번역 호출 없음.
        for (BookLanguage lang : new BookLanguage[]{null, BookLanguage.KO}) {
            BookTranslationService translation = mock(BookTranslationService.class);
            byte[] pdf = render(job(lang, "사랑해", false, BookPhase.FULL, 4), pages(4, true), false, translation);
            verify(translation, never()).translateInto(any(), any());
            try (PDDocument doc = Loader.loadPDF(pdf)) {
                // 예전 그대로: 표지 + 헌정 + 한글 4쪽(속표지·영어 없음)
                assertThat(doc.getNumberOfPages()).isEqualTo(2 + 4);
                if (lang == null) {
                    save("d-ko-only.pdf", pdf);
                    png("d-ko-only-p3.png", new PDFRenderer(doc).renderImageWithDPI(2, 110));
                }
            }
        }
    }

    @Test
    void bilingualBookWithMissingEnglishIsTranslatedAtPdfTime() throws Exception {
        List<BookPage> pages = pages(4, false);
        BookPageRepository repo = mock(BookPageRepository.class);
        BookTranslationService translation = mock(BookTranslationService.class);
        doAnswer(inv -> {
            List<BookPage> list = inv.getArgument(1);
            for (int i = 0; i < list.size(); i++) {
                list.get(i).setTextEn(EN[i % EN.length]);
            }
            return null;
        }).when(translation).translateInto(any(), any());

        byte[] pdf = render(job(BookLanguage.KO_EN, null, false, BookPhase.FULL, 4), pages, false, translation, repo);

        verify(translation).translateInto(any(), eq(pages));
        verify(repo).saveAll(pages);
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1 + 8);
        }
    }

    @Test
    void bilingualBookFailsInsteadOfShippingKoreanOnlyWhenEnglishCannotBeMade() {
        BookTranslationService translation = mock(BookTranslationService.class);
        doThrow(new IllegalStateException(BookTranslationService.FAILURE_MESSAGE))
                .when(translation).translateInto(any(), any());
        StorageService storage = mock(StorageService.class);

        assertThatThrownBy(() -> render(job(BookLanguage.KO_EN, null, false, BookPhase.FULL, 4), pages(4, false),
                false, translation, mock(BookPageRepository.class), storage))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage(BookTranslationService.FAILURE_MESSAGE);
        verify(storage, never()).storeBookPdf(any(), any());
    }

    @Test
    void previewContainsFirstNStoryPages() throws Exception {
        byte[] en = render(job(BookLanguage.KO_EN, null, false, BookPhase.PREVIEW, 24), pages(24, true), false);
        try (PDDocument doc = Loader.loadPDF(en)) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1 + 2 * 4); // 미리보기 4장면 → 8쪽
        }
        byte[] ko = render(job(BookLanguage.KO, null, false, BookPhase.PREVIEW, 24), pages(24, false), false);
        try (PDDocument doc = Loader.loadPDF(ko)) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1 + 4);     // 예전 그대로
        }
    }

    @Test
    void e_hardcoverWrapUsesRealInteriorPageCountForTheSpine() throws Exception {
        BookPageRepository pageRepo = mock(BookPageRepository.class);
        StorageService storage = mock(StorageService.class);
        when(pageRepo.findByVideoJobIdOrderByPageNumberAsc(any())).thenReturn(pages(36, true));
        when(storage.loadByUrl(any())).thenReturn(null);
        when(storage.loadByUrl(eq("img-a"))).thenReturn(illustrationA);
        when(storage.loadByUrl(eq("img-b"))).thenReturn(illustrationB);
        PdfGenerationStepHandler handler = new PdfGenerationStepHandler(pageRepo, mock(StoryCharacterRepository.class),
                storage, mock(EmailNotifier.class), mock(BookTranslationService.class));
        ReflectionTestUtils.setField(handler, "coverTurnInMm", 15f);
        ReflectionTestUtils.setField(handler, "coverPanelWMm", 188f);
        ReflectionTestUtils.setField(handler, "coverPanelHMm", 258f);
        ReflectionTestUtils.setField(handler, "coverSpineMm", 0f);

        byte[] pdf = handler.generateCoverPdf(job(BookLanguage.KO_EN, null, false, BookPhase.FULL, 36));
        save("e-hardcover-wrap-ko-en-36.pdf", pdf);
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
            png("e-hardcover-wrap-ko-en-36.png", new PDFRenderer(doc).renderImageWithDPI(0, 80));
        }
        // 36장면: 한글·영어 = 내지 72쪽 → 책등 13mm, 한글 단독 = 36쪽 → 8.5mm(예전과 같음).
        assertThat(BookLayout.spineMm(BookLayout.interiorPageCount(false, 36, true))).isEqualTo(13f);
        assertThat(BookLayout.spineMm(BookLayout.interiorPageCount(false, 36, false))).isEqualTo(8.5f);
    }

    @Test
    void englishTextDropsGlyphsTheFontLacksAndWrapsOnWords() throws Exception {
        Font gaegu;
        try (var in = getClass().getResourceAsStream("/fonts/Gaegu-Bold.ttf")) {
            gaegu = Font.createFont(Font.TRUETYPE_FONT, in).deriveFont(46f);
        }
        String cleaned = PdfGenerationStepHandler.englishText("“Hi…” she said—wow 😀 `ok`", gaegu);
        assertThat(cleaned).isEqualTo("\"Hi...\" she said - wow 'ok'");
        assertThat(cleaned.codePoints().allMatch(cp -> cp == ' ' || gaegu.canDisplay(cp))).isTrue();

        BufferedImage bi = new BufferedImage(10, 10, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = bi.createGraphics();
        var fm = g.getFontMetrics(gaegu);
        String text = PdfGenerationStepHandler.englishText(String.join(" ", EN), gaegu);
        List<String> lines = PdfGenerationStepHandler.wrapWords(fm, text, 930);
        g.dispose();
        assertThat(String.join(" ", lines)).isEqualTo(text); // 단어 중간에서 끊기지 않음
        assertThat(lines).allSatisfy(l -> assertThat(fm.stringWidth(l)).isLessThanOrEqualTo(930));
    }

    // ---------- 준비물 ----------

    private byte[] render(VideoJob job, List<BookPage> pages, boolean physical) {
        return render(job, pages, physical, mock(BookTranslationService.class));
    }

    private byte[] render(VideoJob job, List<BookPage> pages, boolean physical, BookTranslationService translation) {
        return render(job, pages, physical, translation, mock(BookPageRepository.class));
    }

    private byte[] render(VideoJob job, List<BookPage> pages, boolean physical, BookTranslationService translation,
                          BookPageRepository pageRepo) {
        return render(job, pages, physical, translation, pageRepo, mock(StorageService.class));
    }

    private byte[] render(VideoJob job, List<BookPage> pages, boolean physical, BookTranslationService translation,
                          BookPageRepository pageRepo, StorageService storage) {
        EmailNotifier email = mock(EmailNotifier.class);
        when(pageRepo.findByVideoJobIdOrderByPageNumberAsc(any())).thenReturn(pages);
        when(storage.loadByUrl(any())).thenReturn(null);
        when(storage.loadByUrl(eq("img-a"))).thenReturn(illustrationA);
        when(storage.loadByUrl(eq("img-b"))).thenReturn(illustrationB);
        when(storage.loadByUrl(eq("photo"))).thenReturn(photo);
        when(email.sendBookReady(any(), anyString(), any(), any())).thenReturn(false);

        PdfGenerationStepHandler handler = new PdfGenerationStepHandler(
                pageRepo, mock(StoryCharacterRepository.class), storage, email, translation);
        ReflectionTestUtils.setField(handler, "previewPages", 4);
        ReflectionTestUtils.setField(handler, "hiresScale", 2);
        job.setPhysicalBookRequested(physical);

        handler.execute(job);

        ArgumentCaptor<byte[]> pdf = ArgumentCaptor.forClass(byte[].class);
        verify(storage).storeBookPdf(any(), pdf.capture());
        return pdf.getValue();
    }

    private VideoJob job(BookLanguage language, String dedication, boolean withPhoto, BookPhase phase, int bookPages) {
        return VideoJob.builder()
                .id(1L)
                .outputType(OutputType.BOOK)
                .theme("숲속 모험")
                .protagonistDescription("소영")
                .dedication(dedication)
                .dedicationPhotoUrl(withPhoto ? "photo" : null)
                .bookPhase(phase)
                .bookPages(bookPages)
                .bookLanguage(language)
                .generatedTitle("소영이와 코코의 반짝반짝 숲속 모험")
                .generatedTitleEn("Soyoung and Coco's Sparkling Forest Adventure")
                .build();
    }

    private List<BookPage> pages(int n, boolean english) {
        List<BookPage> list = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            list.add(BookPage.builder()
                    .pageNumber(i + 1)
                    .text(KO[i % KO.length])
                    .textEn(english ? EN[i % EN.length] : null)
                    .imageUrl(i % 2 == 0 ? "img-a" : "img-b")
                    .build());
        }
        return list;
    }

    /** 로컬 견본 그림을 실제 삽화 비율(3:4 세로)로 잘라 쓴다. 파일이 없으면 그라데이션 그림으로 대신한다. */
    private static byte[] illustration(String path, double focusX, Color c1, Color c2) throws Exception {
        File f = new File(path);
        BufferedImage src = f.isFile() ? ImageIO.read(f) : null;
        if (src == null) {
            return jpeg(gradient(1200, 1600, c1, c2));
        }
        int h = src.getHeight(), w = Math.min(src.getWidth(), h * 3 / 4);
        int x = (int) Math.max(0, Math.min(src.getWidth() - w, src.getWidth() * focusX));
        return jpeg(src.getSubimage(x, 0, w, h));
    }

    private static BufferedImage gradient(int w, int h, Color c1, Color c2) {
        BufferedImage bi = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = bi.createGraphics();
        g.setPaint(new GradientPaint(0, 0, c1, w, h, c2));
        g.fillRect(0, 0, w, h);
        g.setColor(new Color(255, 255, 255, 120));
        g.fillOval(w / 5, h / 6, w / 3, w / 3);
        g.dispose();
        return bi;
    }

    private static byte[] jpeg(BufferedImage img) throws Exception {
        BufferedImage rgb = new BufferedImage(img.getWidth(), img.getHeight(), BufferedImage.TYPE_INT_RGB);
        Graphics2D g = rgb.createGraphics();
        g.drawImage(img, 0, 0, null);
        g.dispose();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(rgb, "jpg", out);
        return out.toByteArray();
    }

    private static boolean close(int a, int b) {
        Color x = new Color(a), y = new Color(b);
        return Math.abs(x.getRed() - y.getRed()) + Math.abs(x.getGreen() - y.getGreen())
                + Math.abs(x.getBlue() - y.getBlue()) < 40;
    }

    /** 펼친 면: 왼쪽(leftIdx)·오른쪽(rightIdx) 쪽을 나란히 붙인 그림. */
    private static BufferedImage spread(PDFRenderer r, int leftIdx, int rightIdx) throws Exception {
        BufferedImage l = r.renderImageWithDPI(leftIdx, 110), rt = r.renderImageWithDPI(rightIdx, 110);
        BufferedImage out = new BufferedImage(l.getWidth() + rt.getWidth() + 4, l.getHeight(), BufferedImage.TYPE_INT_RGB);
        Graphics2D g = out.createGraphics();
        g.setColor(new Color(120, 120, 120));
        g.fillRect(0, 0, out.getWidth(), out.getHeight());
        g.drawImage(l, 0, 0, null);
        g.drawImage(rt, l.getWidth() + 4, 0, null);
        g.dispose();
        return out;
    }

    private static void assertPageSize(PDDocument doc, float wMm, float hMm) {
        var box = doc.getPage(2).getMediaBox();
        assertThat(box.getWidth() * 25.4f / 72f).isCloseTo(wMm, org.assertj.core.data.Offset.offset(0.1f));
        assertThat(box.getHeight() * 25.4f / 72f).isCloseTo(hMm, org.assertj.core.data.Offset.offset(0.1f));
    }

    private static void save(String name, byte[] bytes) throws Exception {
        Files.write(outDir.resolve(name), bytes);
    }

    private static void png(String name, BufferedImage img) throws Exception {
        ImageIO.write(img, "png", outDir.resolve(name).toFile());
    }
}
