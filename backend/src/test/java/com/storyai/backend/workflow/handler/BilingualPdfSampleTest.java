package com.storyai.backend.workflow.handler;

import com.storyai.backend.domain.bookpage.BookPage;
import com.storyai.backend.domain.bookpage.BookPageRepository;
import com.storyai.backend.domain.storycharacter.StoryCharacterRepository;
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
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 한글·영어 마주보기 조판을 AI 호출 없이 실제 PDF 코드로 돌려 본다(손으로 쓴 견본 문구 + 로컬 그림).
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
            // 일부러 긴 문구(9~10세 분량 이상) + 폰트에 없는 문장부호: 글자 자동 축소·정리 확인용.
            "Suddenly the path split in two—one way was bright and wide, the other was dark and narrow… "
                    + "Soyoung felt a little scared, and her heart went thump, thump, thump. She looked at the tall trees, "
                    + "then at the tiny lights dancing far away. Coco squeezed her hand and whispered, "
                    + "“It’s okay. If we go together, we can do it.” Soyoung took a deep breath, nodded "
                    + "slowly, and took one brave step forward. Then she took another, and another, until the dark "
                    + "path did not feel so dark anymore. \"Look!\" said Coco. \"The fireflies are showing us the way!\"",
            "They sat side by side and watched the twinkling stars. \"Today was so much fun.\" "
                    + "Soyoung felt warm and happy inside.",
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
    void a_noDedication_koreanLeftEnglishRight() throws Exception {
        byte[] pdf = render(job(null, false, BookPhase.FULL, 4), pages(4, true), false);
        save("a-no-dedication.pdf", pdf);
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            // 표지 + (한글, 영어) × 4
            assertThat(doc.getNumberOfPages()).isEqualTo(1 + 8);
            assertTrimSize(doc, 185f, 255f);
            PDFRenderer r = new PDFRenderer(doc);
            png("a-p1-cover.png", r.renderImageWithDPI(0, 110));
            png("a-spread-p2-p3.png", spread(r, 1, 2));        // 한글① | 영어①
            png("a-spread-p4-p5.png", spread(r, 3, 4));        // 한글②(글 위) | 영어②
            png("a-spread-p6-p7-long-text.png", spread(r, 5, 6)); // 긴 영어 문구
            png("a-p7-english-long-full.png", r.renderImageWithDPI(6, 152));
            png("a-p3-english-full.png", r.renderImageWithDPI(2, 152));
        }
    }

    @Test
    void b_withDedication_titlePageKeepsKoreanOnTheLeft() throws Exception {
        byte[] pdf = render(job("사랑하는 소영이에게,\n네가 태어난 날부터 매일이 모험이었단다.", true, BookPhase.FULL, 4),
                pages(4, true), false);
        save("b-with-dedication.pdf", pdf);
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            // 표지 + 헌정 + 속표지 + (한글, 영어) × 4
            assertThat(doc.getNumberOfPages()).isEqualTo(3 + 8);
            PDFRenderer r = new PDFRenderer(doc);
            png("b-spread-p2-p3-dedication-title.png", spread(r, 1, 2));
            png("b-spread-p4-p5.png", spread(r, 3, 4));
        }
    }

    @Test
    void c_printVariant_hasBleedAndCropMarksOnEnglishPages() throws Exception {
        byte[] pdf = render(job(null, false, BookPhase.FULL, 4), pages(4, true), true);
        save("c-print-bleed.pdf", pdf);
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1 + 8);
            assertTrimSize(doc, 195f, 265f); // 사방 5mm 재단여백
            PDFRenderer r = new PDFRenderer(doc);
            BufferedImage en = r.renderImageWithDPI(2, 152);
            png("c-p3-english-print.png", en);
            png("c-spread-p2-p3-print.png", spread(r, 1, 2));
            // 재단여백(바깥 5mm)까지 종이색이 채워져야 한다(흰 여백 금지). 재단선 표식을 피해 변 가운데를 본다.
            Color edge = new Color(en.getRGB(4, en.getHeight() / 2));
            assertThat(edge.getRed()).isBetween(240, 255);
            assertThat(edge.getBlue()).isBetween(225, 248); // 순백(255)이 아닌 크림
        }
    }

    @Test
    void d_missingEnglishFallsBackToKoreanOnly() throws Exception {
        List<BookPage> pages = pages(4, true);
        pages.get(2).setTextEn(null);
        byte[] pdf = render(job("사랑해", false, BookPhase.FULL, 4), pages, false);
        save("d-fallback-korean-only.pdf", pdf);
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            // 예전 그대로: 표지 + 헌정 + 한글 4쪽(속표지·영어 없음)
            assertThat(doc.getNumberOfPages()).isEqualTo(2 + 4);
            png("d-p3-korean-only.png", new PDFRenderer(doc).renderImageWithDPI(2, 110));
        }
    }

    @Test
    void previewContainsFirstNStoryPagesAsPairs() throws Exception {
        List<BookPage> pages = pages(24, true);
        byte[] pdf = render(job(null, false, BookPhase.PREVIEW, 24), pages, false);
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1 + 2 * 4); // 미리보기 4장면 → 8쪽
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
        PdfGenerationStepHandler handler = new PdfGenerationStepHandler(
                pageRepo, mock(StoryCharacterRepository.class), storage, mock(EmailNotifier.class));
        ReflectionTestUtils.setField(handler, "coverTurnInMm", 15f);
        ReflectionTestUtils.setField(handler, "coverPanelWMm", 188f);
        ReflectionTestUtils.setField(handler, "coverPanelHMm", 258f);
        ReflectionTestUtils.setField(handler, "coverSpineMm", 0f);

        byte[] pdf = handler.generateCoverPdf(job(null, false, BookPhase.FULL, 36));
        save("e-hardcover-wrap-36.pdf", pdf);
        try (PDDocument doc = Loader.loadPDF(pdf)) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
            png("e-hardcover-wrap-36.png", new PDFRenderer(doc).renderImageWithDPI(0, 80));
        }
        // 36장면 마주보기 = 내지 72쪽 → 책등 13mm(예전 계산이면 8.5mm).
        assertThat(BookLayout.spineMm(BookLayout.interiorPageCount(false, 36, true))).isEqualTo(13f);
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
        String text = String.join(" ", EN);
        List<String> lines = PdfGenerationStepHandler.wrapWords(fm, text, 850);
        g.dispose();
        assertThat(String.join(" ", lines)).isEqualTo(text); // 단어 중간에서 끊기지 않음
        assertThat(lines).allSatisfy(l -> assertThat(fm.stringWidth(l)).isLessThanOrEqualTo(850));
    }

    // ---------- 준비물 ----------

    private byte[] render(VideoJob job, List<BookPage> pages, boolean physical) {
        BookPageRepository pageRepo = mock(BookPageRepository.class);
        StorageService storage = mock(StorageService.class);
        EmailNotifier email = mock(EmailNotifier.class);
        when(pageRepo.findByVideoJobIdOrderByPageNumberAsc(any())).thenReturn(pages);
        when(storage.loadByUrl(any())).thenReturn(null);
        when(storage.loadByUrl(eq("img-a"))).thenReturn(illustrationA);
        when(storage.loadByUrl(eq("img-b"))).thenReturn(illustrationB);
        when(storage.loadByUrl(eq("photo"))).thenReturn(photo);
        when(email.sendBookReady(any(), anyString(), any(), any())).thenReturn(false);

        PdfGenerationStepHandler handler = new PdfGenerationStepHandler(
                pageRepo, mock(StoryCharacterRepository.class), storage, email);
        ReflectionTestUtils.setField(handler, "previewPages", 4);
        ReflectionTestUtils.setField(handler, "hiresScale", 2);
        job.setPhysicalBookRequested(physical);

        handler.execute(job);

        ArgumentCaptor<byte[]> pdf = ArgumentCaptor.forClass(byte[].class);
        verify(storage).storeBookPdf(any(), pdf.capture());
        return pdf.getValue();
    }

    private VideoJob job(String dedication, boolean withPhoto, BookPhase phase, int bookPages) {
        return VideoJob.builder()
                .id(1L)
                .outputType(OutputType.BOOK)
                .theme("숲속 모험")
                .protagonistDescription("소영")
                .dedication(dedication)
                .dedicationPhotoUrl(withPhoto ? "photo" : null)
                .bookPhase(phase)
                .bookPages(bookPages)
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

    private static void assertTrimSize(PDDocument doc, float wMm, float hMm) {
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
