package com.storyai.backend.account;

import com.storyai.backend.ai.voice.ElevenLabsClient;
import com.storyai.backend.auth.LoginIdentity;
import com.storyai.backend.domain.bookpage.BookPage;
import com.storyai.backend.domain.bookpage.BookPageRepository;
import com.storyai.backend.domain.characterprofile.CharacterProfile;
import com.storyai.backend.domain.media.MediaAsset;
import com.storyai.backend.domain.review.Review;
import com.storyai.backend.domain.review.ReviewRepository;
import com.storyai.backend.domain.scene.Scene;
import com.storyai.backend.domain.storycharacter.StoryCharacter;
import com.storyai.backend.domain.support.SupportPostRepository;
import com.storyai.backend.domain.user.UserRepository;
import com.storyai.backend.domain.videojob.JobStatus;
import com.storyai.backend.domain.videojob.VideoJob;
import com.storyai.backend.domain.videojob.VideoJobRepository;
import com.storyai.backend.identity.IdentityRecordRepository;
import com.storyai.backend.identity.IdentityService;
import com.storyai.backend.storage.StorageService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 홈페이지 회원 탈퇴. 로그인한 본인 계정만 지운다.
 *
 * - 구매를 확정한 주문: 전자상거래법상 거래 기록(주문번호·금액·결제일·받는 사람·연락처·주소)은 5년 보관해야 해서
 *   주문 줄은 남기고, 아이 사진·이야기·만든 결과물·음성 모델은 지운다({@link VideoJob#scrubForAccountDeletion()}).
 *   결제 기록(payment), 환불 요청(refund_request)도 법정 보존 기록이라 그대로 둔다.
 * - 구매하지 않은 미리보기: 주문 줄째 지운다.
 * - 후기·고객센터 글, 본인인증 기록, 회원 줄: 지운다.
 * - 만드는 중인 구매 주문이 있으면 결과물을 보내기 전에 지워지지 않도록 탈퇴를 막는다.
 *
 * 게임(히어로 탐험대) 계정은 따로이며 게임의 보호자 화면에서 지운다.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AccountDeletionService {

    private final VideoJobRepository videoJobRepository;
    private final BookPageRepository bookPageRepository;
    private final ReviewRepository reviewRepository;
    private final SupportPostRepository supportPostRepository;
    private final IdentityRecordRepository identityRecordRepository;
    private final UserRepository userRepository;
    private final StorageService storage;
    private final ElevenLabsClient elevenLabs;

    /** 지운 결과 요약(화면 안내용). */
    public record Result(int deletedBooks, int keptOrders, int deletedReviews, int deletedPosts) {
    }

    @Transactional
    public Result delete(Authentication auth) {
        String identity = LoginIdentity.identityOf(auth);
        if (identity == null || identity.isBlank() || !(auth instanceof OAuth2AuthenticationToken token)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "로그인이 필요해요.");
        }
        String provider = token.getAuthorizedClientRegistrationId();
        String providerId = providerIdOf(token);

        List<VideoJob> jobs = videoJobRepository.findByRequesterEmailOrderByCreatedAtDesc(identity);
        for (VideoJob j : jobs) {
            if (j.getConfirmedAt() != null && j.getStatus() != JobStatus.COMPLETED && j.getStatus() != JobStatus.FAILED) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "만들고 있는 동화책이 있어요. 완성된 뒤에 탈퇴해 주세요.");
            }
        }

        int deletedBooks = 0, keptOrders = 0;
        for (VideoJob j : jobs) {
            Set<String> files = filesOf(j);
            bookPageRepository.findByVideoJobIdOrderByPageNumberAsc(j.getId()).stream()
                    .map(BookPage::getImageUrl).forEach(files::add);
            bookPageRepository.deleteByVideoJobId(j.getId());
            elevenLabs.deleteVoice(j.getParentVoiceId()); // 복제 음성이 아직 남아 있으면 지운다(실패해도 계속)
            if (j.getConfirmedAt() != null) {
                j.scrubForAccountDeletion();
                videoJobRepository.save(j);
                keptOrders++;
            } else {
                videoJobRepository.delete(j);
                deletedBooks++;
            }
            removeFiles(j.getId(), files);
        }

        int deletedReviews = 0;
        if (provider != null && providerId != null) {
            List<Review> reviews = reviewRepository.findByProviderAndProviderId(provider, providerId);
            reviews.forEach(r -> storage.deleteByUrl(r.getPhotoUrlInternal()));
            reviewRepository.deleteAll(reviews);
            deletedReviews = reviews.size();
        }

        var posts = supportPostRepository.findByAuthorIdentity(identity);
        supportPostRepository.deleteAll(posts);

        identityRecordRepository.findByServiceAndAccountKey(IdentityService.SITE, identity)
                .ifPresent(identityRecordRepository::delete);

        if (provider != null && providerId != null) {
            userRepository.findByProviderAndProviderId(provider, providerId).ifPresent(userRepository::delete);
        }

        log.info("회원 탈퇴: provider={}, 지운 미리보기 {}건, 기록만 남긴 주문 {}건, 후기 {}건, 글 {}건",
                provider, deletedBooks, keptOrders, deletedReviews, posts.size());
        return new Result(deletedBooks, keptOrders, deletedReviews, posts.size());
    }

    /** 주문에 딸린 사진·그림·PDF·영상 파일 주소. 지우기 전에 모아 둔다. */
    private Set<String> filesOf(VideoJob j) {
        Set<String> urls = new LinkedHashSet<>();
        urls.add(j.getDedicationPhotoUrl());
        urls.add(j.getResultUrl());
        urls.add(j.getResultVideoUrl());
        urls.add(j.getNarrationVideoUrl());
        CharacterProfile cp = j.getCharacterProfile();
        if (cp != null) {
            urls.addAll(cp.getSourcePhotoUrls());
            urls.add(cp.getReferenceImageUrl());
        }
        for (StoryCharacter c : j.getStoryCharacters()) {
            urls.addAll(c.getPhotoUrls());
            urls.add(c.getCharacterSheetUrl());
            urls.add(c.getEverydaySheetUrl());
        }
        for (Scene s : j.getScenes()) {
            urls.add(s.getImageUrl());
            urls.add(s.getVideoUrl());
            urls.add(s.getVoiceAudioUrl());
        }
        for (MediaAsset m : j.getMediaAssets()) {
            urls.add(m.getUrl());
        }
        urls.add(StorageService.URL_PREFIX + "book-" + j.getId() + ".pdf");
        return urls;
    }

    /** 파일 지우기는 되는 데까지 한다(하나가 실패해도 탈퇴는 계속). */
    private void removeFiles(Long jobId, Set<String> urls) {
        List<String> list = new ArrayList<>(urls);
        list.removeIf(u -> u == null || u.isBlank());
        try {
            storage.deleteGenerated(jobId);
        } catch (Exception e) {
            log.warn("탈퇴 파일 정리 실패(gen/{}): {}", jobId, e.getMessage());
        }
        for (String u : list) {
            try {
                storage.deleteByUrl(u);
            } catch (Exception e) {
                log.warn("탈퇴 파일 정리 실패({}): {}", u, e.getMessage());
            }
        }
    }

    private static String providerIdOf(OAuth2AuthenticationToken t) {
        Map<String, Object> attrs = t.getPrincipal().getAttributes();
        Object id = "kakao".equals(t.getAuthorizedClientRegistrationId()) ? attrs.get("id") : attrs.get("sub");
        return id == null ? null : id.toString();
    }
}
