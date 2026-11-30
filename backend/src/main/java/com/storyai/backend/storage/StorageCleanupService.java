package com.storyai.backend.storage;

import com.storyai.backend.domain.videojob.BookPhase;
import com.storyai.backend.domain.videojob.JobStatus;
import com.storyai.backend.domain.videojob.VideoJob;
import com.storyai.backend.domain.videojob.VideoJobRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/**
 * 저장소(볼륨) 정리. 파일만 지우고 DB의 이력·주문정보는 보존한다.
 * 정리 원칙:
 *  - 실패한 건: 생성 이미지(gen/{id}) 삭제 — 쓸모없음
 *  - 미리보기만 하고 확정 안 한 건(오래된 것): gen/{id} 삭제 — PDF도 없으니 이력만 남김
 *  - 업로드 원본 사진(uploads/): 전량 삭제 대상(생성 끝나면 불필요 + 개인정보 파기)
 *  - DB에 없는 주문의 gen/{id}: 삭제 — 주인 없는 파일
 *  - 구매 완료 건의 PDF/영상: 절대 삭제하지 않음
 * 매일 새벽 정리에 더해, 남은 용량이 모자라면(부팅 직후·매시간 점검) 바로 정리한다.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class StorageCleanupService {

    private final StorageService storage;
    private final VideoJobRepository videoJobRepository;

    /** 이 일수보다 오래된 "미확정 미리보기"의 생성 이미지를 정리한다. */
    @Value("${storyai.storage.cleanup.preview-keep-days:3}")
    private int previewKeepDays;

    /** 남은 용량이 이보다 적으면 새벽까지 기다리지 않고 바로 정리한다. */
    @Value("${storyai.storage.cleanup.low-space-mb:1024}")
    private long lowSpaceMb;

    /** 급히 정리할 때도 이보다 최근에 올린 사진은 남긴다(만드는 중인 주문이 쓰고 있을 수 있다). */
    private static final Duration UPLOAD_KEEP = Duration.ofHours(6);

    /** 현재 사용량 요약(관리자 화면). */
    public Map<String, Object> usage() {
        Map<String, Object> m = new LinkedHashMap<>();
        long free = storage.usableSpaceBytes();
        m.put("남은용량MB", free < 0 ? -1 : free / (1024 * 1024));
        m.put("업로드사진MB", storage.dirSizeBytes("uploads") / (1024 * 1024));
        m.put("생성이미지MB", storage.dirSizeBytes("gen") / (1024 * 1024));
        m.put("마스코트MB", storage.dirSizeBytes("shared") / (1024 * 1024));
        m.put("경로", storage.rootPath());
        return m;
    }

    /**
     * 안전 정리 실행. 삭제 결과 요약을 반환한다.
     * @param dropUploads 업로드 원본 사진을 전량 삭제할지(개인정보 파기 겸함)
     */
    @Transactional
    public Map<String, Object> cleanup(boolean dropUploads) {
        return cleanup(dropUploads ? Duration.ZERO : null);
    }

    /** @param uploadKeep 이보다 오래된 업로드 원본을 삭제(ZERO=전량, null=업로드는 건드리지 않음) */
    private Map<String, Object> cleanup(Duration uploadKeep) {
        long freed = 0;
        int failedCleaned = 0, previewCleaned = 0, orphanCleaned = 0;
        LocalDateTime cutoff = LocalDateTime.now().minusDays(Math.max(0, previewKeepDays));
        Set<Long> known = new HashSet<>();

        for (VideoJob job : videoJobRepository.findAll()) {
            known.add(job.getId());
            boolean isFailed = job.getStatus() == JobStatus.FAILED;
            boolean isUnconfirmedPreview = job.getConfirmedAt() == null
                    && job.getBookPhase() == BookPhase.PREVIEW
                    && job.getCreatedAt() != null && job.getCreatedAt().isBefore(cutoff);

            // 확정(구매)된 건은 PDF/영상이 gen 밖에 있지만, 안전을 위해 gen 삭제 대상에서 제외한다.
            if (job.getConfirmedAt() != null) {
                continue;
            }
            if (isFailed) {
                freed += storage.deleteGenerated(job.getId());
                failedCleaned++;
            } else if (isUnconfirmedPreview) {
                freed += storage.deleteGenerated(job.getId());
                previewCleaned++;
            }
        }

        // DB에서 지워진 주문의 파일
        for (Long id : storage.generatedJobIds()) {
            if (!known.contains(id)) {
                freed += storage.deleteGenerated(id);
                orphanCleaned++;
            }
        }

        long uploadsFreed = 0;
        if (uploadKeep != null) {
            uploadsFreed = uploadKeep.isZero() ? storage.deleteAllUploads() : storage.deleteUploadsOlderThan(uploadKeep);
            freed += uploadsFreed;
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("확보MB", freed / (1024 * 1024));
        result.put("실패건정리", failedCleaned);
        result.put("미확정미리보기정리", previewCleaned);
        result.put("주인없는파일정리", orphanCleaned);
        result.put("업로드원본삭제MB", uploadsFreed / (1024 * 1024));
        result.put("남은용량MB", storage.usableSpaceBytes() / (1024 * 1024));
        log.info("저장소 정리 완료: {}", result);
        return result;
    }

    /** 부팅 직후 한 번 점검. 볼륨이 꽉 찬 채로 다시 켜졌을 때 바로 숨통을 틔운다. 실패해도 부팅은 막지 않는다. */
    @EventListener(ApplicationReadyEvent.class)
    public void cleanupOnBoot() {
        cleanupIfLow("부팅");
    }

    /** 매시간 점검: 남은 용량이 모자랄 때만 정리한다. */
    @Scheduled(fixedDelayString = "${storyai.storage.cleanup.check-ms:3600000}", initialDelayString = "${storyai.storage.cleanup.check-ms:3600000}")
    public void hourlyCheck() {
        cleanupIfLow("매시간 점검");
    }

    private void cleanupIfLow(String why) {
        try {
            long free = storage.usableSpaceBytes();
            if (free < 0 || free / (1024 * 1024) >= lowSpaceMb) {
                return;
            }
            log.warn("저장소 남은 용량 {}MB < {}MB ({}) → 바로 정리", free / (1024 * 1024), lowSpaceMb, why);
            cleanup(UPLOAD_KEEP);
        } catch (Exception e) {
            log.warn("저장소 급한 정리 실패({}): {}", why, e.getMessage());
        }
    }

    /** 매일 새벽 4시 자동 정리(업로드 원본 포함). 볼륨이 다시 차는 것을 예방. */
    @Scheduled(cron = "${storyai.storage.cleanup.cron:0 0 4 * * *}")
    public void scheduledCleanup() {
        try {
            cleanup(true);
        } catch (Exception e) {
            log.warn("예약 저장소 정리 실패: {}", e.getMessage());
        }
    }
}
