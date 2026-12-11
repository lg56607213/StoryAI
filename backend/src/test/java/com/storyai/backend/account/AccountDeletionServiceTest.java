package com.storyai.backend.account;

import com.storyai.backend.domain.media.MediaAsset;
import com.storyai.backend.domain.media.MediaType;
import com.storyai.backend.domain.review.Review;
import com.storyai.backend.domain.review.ReviewRepository;
import com.storyai.backend.domain.scene.Scene;
import com.storyai.backend.domain.storycharacter.CharacterRole;
import com.storyai.backend.domain.storycharacter.StoryCharacter;
import com.storyai.backend.domain.storycharacter.StoryCharacterRepository;
import com.storyai.backend.domain.support.SupportPost;
import com.storyai.backend.domain.support.SupportPostRepository;
import com.storyai.backend.domain.user.User;
import com.storyai.backend.domain.user.UserRepository;
import com.storyai.backend.domain.videojob.BookPhase;
import com.storyai.backend.domain.videojob.JobStatus;
import com.storyai.backend.domain.videojob.OutputType;
import com.storyai.backend.domain.videojob.StoryTheme;
import com.storyai.backend.domain.videojob.VideoJob;
import com.storyai.backend.domain.videojob.VideoJobRepository;
import com.storyai.backend.identity.IdentityRecord;
import com.storyai.backend.identity.IdentityRecordRepository;
import com.storyai.backend.identity.IdentityService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
class AccountDeletionServiceTest {

    @Autowired AccountDeletionService service;
    @Autowired VideoJobRepository jobs;
    @Autowired StoryCharacterRepository characters;
    @Autowired ReviewRepository reviews;
    @Autowired SupportPostRepository posts;
    @Autowired IdentityRecordRepository identities;
    @Autowired UserRepository users;
    @Autowired TransactionTemplate tx;

    private static OAuth2AuthenticationToken googleLogin(String sub, String email) {
        var authorities = List.of(new SimpleGrantedAuthority("ROLE_USER"));
        var user = new DefaultOAuth2User(authorities, Map.of("sub", sub, "email", email, "name", "보호자"), "sub");
        return new OAuth2AuthenticationToken(user, authorities, "google");
    }

    /** 사진·장면·그림이 딸린 주문 하나를 만든다. confirmed 면 구매를 확정한 주문. */
    private Long book(String requester, boolean confirmed, JobStatus status) {
        return tx.execute(s -> {
            VideoJob j = VideoJob.builder()
                    .outputType(OutputType.BOOK).bookPhase(confirmed ? BookPhase.FULL : BookPhase.PREVIEW)
                    .storyTheme(StoryTheme.SPACE).theme("지우의 직접 주제").customTheme("지우의 직접 주제")
                    .protagonistDescription("지우").dedication("사랑하는 지우에게")
                    .generatedTitle("지우의 우주 모험").status(status).build();
            j.setRequesterEmail(requester);
            if (confirmed) {
                j.setConfirmedAt(LocalDateTime.now());
                j.setDeliveryEmail(requester);
                j.setRecipientName("김보호");
                j.setRecipientPhone("010-0000-0000");
                j.setShippingAddress("서울시 어딘가 1");
            }
            j = jobs.save(j);
            StoryCharacter c = StoryCharacter.builder().videoJob(j).name("지우").role(CharacterRole.MAIN)
                    .photoUrls(List.of("/api/files/uploads/test-photo.jpg")).build();
            j.getStoryCharacters().add(c);
            Scene sc = Scene.builder().videoJob(j).sceneNumber(1).build();
            j.getScenes().add(sc);
            j.getMediaAssets().add(MediaAsset.builder().videoJob(j).scene(sc).type(MediaType.SCENE_IMAGE)
                    .url("/api/files/gen/x/scene-1.png").build());
            return jobs.save(j).getId();
        });
    }

    @Test
    void 탈퇴하면_미리보기는_지우고_구매주문은_거래기록만_남긴다() {
        String me = "parent-a@example.com";
        Long preview = book(me, false, JobStatus.COMPLETED);
        Long bought = book(me, true, JobStatus.COMPLETED);
        Long others = book("someone-else@example.com", false, JobStatus.COMPLETED);
        reviews.save(new Review("보호자", "google", "sub-a", 5, "좋아요", null));
        reviews.save(new Review("다른 분", "google", "sub-b", 4, "괜찮아요", null));
        posts.save(new SupportPost(SupportPost.Kind.QNA, "기타", "질문", "내용", "보호자", me, true));
        IdentityRecord idr = new IdentityRecord(IdentityService.SITE, me);
        idr.setCiHash("x".repeat(64));
        idr.setVerifiedAt(LocalDateTime.now());
        identities.save(idr);
        users.save(new User("google", "sub-a", me, "보호자"));

        AccountDeletionService.Result r = service.delete(googleLogin("sub-a", me));

        assertThat(r.deletedBooks()).isEqualTo(1);
        assertThat(r.keptOrders()).isEqualTo(1);
        assertThat(jobs.findById(preview)).isEmpty();
        assertThat(jobs.findById(others)).isPresent();

        tx.executeWithoutResult(s -> {
            VideoJob kept = jobs.findById(bought).orElseThrow();
            // 거래 기록은 남는다
            assertThat(kept.getConfirmedAt()).isNotNull();
            assertThat(kept.getRecipientName()).isEqualTo("김보호");
            assertThat(kept.getShippingAddress()).isEqualTo("서울시 어딘가 1");
            // 아이 정보·이야기·결과물은 지운다
            assertThat(kept.getProtagonistDescription()).doesNotContain("지우");
            assertThat(kept.getTheme()).doesNotContain("지우");
            assertThat(kept.getCustomTheme()).isNull();
            assertThat(kept.getDedication()).isNull();
            assertThat(kept.getGeneratedTitle()).isNull();
            assertThat(kept.isHiddenByUser()).isTrue();
            assertThat(kept.getStoryCharacters()).isEmpty();
            assertThat(kept.getScenes()).isEmpty();
            assertThat(kept.getMediaAssets()).isEmpty();
        });
        assertThat(characters.findByVideoJobIdOrderByIdAsc(bought)).isEmpty();

        assertThat(reviews.findByProviderAndProviderId("google", "sub-a")).isEmpty();
        assertThat(reviews.findByProviderAndProviderId("google", "sub-b")).hasSize(1);
        assertThat(posts.findByAuthorIdentity(me)).isEmpty();
        assertThat(identities.findByServiceAndAccountKey(IdentityService.SITE, me)).isEmpty();
        assertThat(users.findByProviderAndProviderId("google", "sub-a")).isEmpty();
    }

    @Test
    void 만들고_있는_구매주문이_있으면_탈퇴를_막는다() {
        String me = "parent-b@example.com";
        Long running = book(me, true, JobStatus.RUNNING);
        users.save(new User("google", "sub-c", me, "보호자"));

        assertThatThrownBy(() -> service.delete(googleLogin("sub-c", me)))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("만들고 있는 동화책");
        assertThat(jobs.findById(running)).isPresent();
        assertThat(users.findByProviderAndProviderId("google", "sub-c")).isPresent();
    }
}
