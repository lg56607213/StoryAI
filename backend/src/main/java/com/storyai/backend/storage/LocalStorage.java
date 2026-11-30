package com.storyai.backend.storage;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

/**
 * 로컬 볼륨 파일 저장소(기본). 업로드 사진·생성 이미지·PDF를 로컬 디렉터리에 저장/조회한다.
 * storyai.storage.provider=r2 이면 이 빈 대신 {@link R2Storage}가 활성화된다.
 * URL 규칙: 저장 파일은 "/api/files/{key}" 로 서빙된다 (key = root 기준 상대경로).
 */
@Component
@ConditionalOnProperty(name = "storyai.storage.provider", havingValue = "local", matchIfMissing = true)
public class LocalStorage implements StorageService {

    private final Path root;

    public LocalStorage(@Value("${storyai.storage.local-dir:./storage}") String dir) {
        this.root = Path.of(dir).toAbsolutePath().normalize();
    }

    // --- 업로드 사진 ---
    public String storeUpload(byte[] bytes, String ext) {
        String safeExt = (ext == null || ext.isBlank()) ? "bin" : ext.replaceAll("[^a-zA-Z0-9]", "");
        String key = "uploads/" + UUID.randomUUID() + "." + safeExt;
        writeKey(key, bytes);
        return URL_PREFIX + key;
    }

    // --- 생성 이미지 (캐릭터 시트, 페이지 삽화) ---
    public String storeGenerated(Long jobId, String name, byte[] bytes) {
        String key = "gen/" + jobId + "/" + name;
        writeKey(key, bytes);
        return URL_PREFIX + key;
    }

    // --- 공용 에셋 (잡에 종속되지 않음: 마스코트 "히어로 친구들" 시트 등) ---

    /** 공용 에셋 저장. 한 번 만들면 모든 주문에서 재사용한다. */
    public String storeShared(String name, byte[] bytes) {
        writeKey("shared/" + name, bytes);
        return URL_PREFIX + "shared/" + name;
    }

    /** 공용 에셋 읽기. 없으면 null. */
    public byte[] readShared(String name) {
        return readKey("shared/" + name);
    }

    /** 공용 에셋 URL(존재 여부와 무관하게 규칙상의 URL). */
    public String sharedUrl(String name) {
        return URL_PREFIX + "shared/" + name;
    }

    /** 우리 저장소("/api/files/...") URL로부터 바이트를 읽는다. 외부 URL/placeholder/미존재는 null. */
    public byte[] loadByUrl(String url) {
        if (url == null || !url.startsWith(URL_PREFIX)) {
            return null; // 외부 http URL, placeholder 등은 로컬 파일이 아님
        }
        String key = url.substring(URL_PREFIX.length());
        Path p = resolveKey(key);
        if (p == null || !Files.exists(p)) {
            return null;
        }
        return read(p);
    }

    public byte[] readKey(String key) {
        Path p = resolveKey(key);
        if (p == null || !Files.exists(p)) {
            return null;
        }
        return read(p);
    }

    /** 경로 탈출 방지: root 밖으로 나가거나 잘못된 문자면 null. */
    private Path resolveKey(String key) {
        try {
            Path p = root.resolve(key).normalize();
            return p.startsWith(root) ? p : null;
        } catch (RuntimeException e) {
            return null; // InvalidPathException 등
        }
    }

    private void writeKey(String key, byte[] bytes) {
        Path p = resolveKey(key);
        if (p == null) {
            throw new IllegalArgumentException("잘못된 저장 경로: " + key);
        }
        write(p, bytes);
    }

    // --- 책 PDF (키 기반: book-{jobId}.pdf) ---
    @Override
    public void storeBookPdf(Long jobId, byte[] bytes) {
        writeKey(bookPdfKey(jobId), bytes);
    }

    @Override
    public byte[] readBookPdf(Long jobId) {
        return readKey(bookPdfKey(jobId));
    }

    @Override
    public boolean bookPdfExists(Long jobId) {
        Path p = resolveKey(bookPdfKey(jobId));
        return p != null && Files.exists(p);
    }

    private String bookPdfKey(Long jobId) {
        return "book-" + jobId + ".pdf";
    }

    private void write(Path path, byte[] bytes) {
        try {
            Files.createDirectories(path.getParent());
            Files.write(path, bytes);
        } catch (IOException e) {
            throw new UncheckedIOException("파일 저장 실패: " + path, e);
        }
    }

    private byte[] read(Path path) {
        try {
            return Files.readAllBytes(path);
        } catch (IOException e) {
            throw new UncheckedIOException("파일 읽기 실패: " + path, e);
        }
    }

    // --- 진단용(관리자 화면) ---

    /** 저장 루트 경로. */
    public String rootPath() {
        return root.toString();
    }

    /** 저장 가능한 남은 용량(바이트). 확인 불가하면 -1. */
    public long usableSpaceBytes() {
        try {
            Files.createDirectories(root);
            return root.toFile().getUsableSpace();
        } catch (Exception e) {
            return -1;
        }
    }

    /** 하위 디렉터리(uploads/gen/…)별 사용량(바이트). 비어있으면 0. */
    public long dirSizeBytes(String sub) {
        Path p = resolveKey(sub);
        if (p == null || !Files.exists(p)) {
            return 0;
        }
        try (var walk = Files.walk(p)) {
            return walk.filter(Files::isRegularFile).mapToLong(f -> {
                try {
                    return Files.size(f);
                } catch (IOException e) {
                    return 0;
                }
            }).sum();
        } catch (IOException e) {
            return 0;
        }
    }

    /** 특정 잡의 생성 이미지 폴더(gen/{jobId})를 통째로 삭제. 삭제한 바이트 반환. */
    public long deleteGenerated(Long jobId) {
        return deleteTree(resolveKey("gen/" + jobId));
    }

    /** 업로드 원본 사진 전체 삭제(생성이 끝나면 불필요 + 개인정보 파기). 삭제한 바이트 반환. */
    public long deleteAllUploads() {
        return deleteTree(resolveKey("uploads"));
    }

    @Override
    public long deleteUploadsOlderThan(java.time.Duration age) {
        Path dir = resolveKey("uploads");
        if (dir == null || !Files.exists(dir)) {
            return 0;
        }
        long cutoff = System.currentTimeMillis() - age.toMillis();
        long freed = 0;
        try (var files = Files.list(dir)) {
            for (Path f : (Iterable<Path>) files::iterator) {
                try {
                    if (Files.isRegularFile(f) && Files.getLastModifiedTime(f).toMillis() < cutoff) {
                        long size = Files.size(f);
                        Files.deleteIfExists(f);
                        freed += size;
                    }
                } catch (IOException ignore) {
                    // best-effort
                }
            }
        } catch (IOException ignore) {
            // best-effort
        }
        return freed;
    }

    @Override
    public java.util.List<Long> generatedJobIds() {
        Path dir = resolveKey("gen");
        if (dir == null || !Files.exists(dir)) {
            return java.util.List.of();
        }
        try (var dirs = Files.list(dir)) {
            return dirs.filter(Files::isDirectory)
                    .map(p -> p.getFileName().toString())
                    .filter(n -> n.matches("[0-9]{1,18}"))
                    .map(Long::valueOf)
                    .toList();
        } catch (IOException e) {
            return java.util.List.of();
        }
    }

    /** 업로드 URL 하나를 파일에서 삭제. */
    public void deleteByUrl(String url) {
        if (url == null || !url.startsWith(URL_PREFIX)) {
            return;
        }
        Path p = resolveKey(url.substring(URL_PREFIX.length()));
        if (p != null) {
            try {
                Files.deleteIfExists(p);
            } catch (IOException ignore) {
                // best-effort
            }
        }
    }

    /** 트리 삭제(루트 밖이면 안전하게 무시). 삭제한 총 바이트 반환. */
    private long deleteTree(Path dir) {
        if (dir == null || !Files.exists(dir) || !dir.startsWith(root)) {
            return 0;
        }
        long[] freed = {0};
        try (var walk = Files.walk(dir)) {
            walk.sorted(java.util.Comparator.reverseOrder()).forEach(p -> {
                try {
                    if (Files.isRegularFile(p)) {
                        freed[0] += Files.size(p);
                    }
                    Files.deleteIfExists(p);
                } catch (IOException ignore) {
                    // best-effort
                }
            });
        } catch (IOException ignore) {
            // best-effort
        }
        return freed[0];
    }

    /** 실제로 파일을 쓸 수 있는지(권한·용량 포함) 확인한다. */
    public boolean writable() {
        try {
            Files.createDirectories(root);
            Path probe = root.resolve(".write-probe");
            Files.write(probe, new byte[]{1});
            Files.deleteIfExists(probe);
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
