package com.storyai.backend.identity;

import com.fasterxml.jackson.databind.JsonNode;
import com.storyai.backend.auth.LoginIdentity;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.time.ZoneId;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.function.Supplier;

/**
 * 본인인증(포트원 V1) — 게임과 홈페이지가 함께 쓴다. 스위치 IDENTITY_REQUIRED 가 꺼져 있으면 아무 일도 하지 않는다.
 *
 * 규칙: 인증한 사람이 만 14세 미만이면 받지 않는다(보호자가 인증해야 한다). 같은 사람(CI)은 서비스마다 한 계정만.
 * 이름·생일·CI 원문은 저장하지도 로그에 남기지도 않는다.
 */
@Service
public class IdentityService {

    public static final String GAME = "game", SITE = "site";
    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    public record Result(boolean adult, Integer birthYear, LocalDateTime verifiedAt) {
    }

    private final PortOneApi portOne;
    private final IdentityRecordRepository repo;
    private final boolean required;
    private final String impCode;
    private final boolean keysSet;
    private final String hashKey;
    private final Supplier<LocalDate> today;

    @Autowired
    public IdentityService(PortOneApi portOne, IdentityRecordRepository repo,
                           @Value("${storyai.identity.required:false}") boolean required,
                           @Value("${storyai.identity.portone.imp-code:}") String impCode,
                           @Value("${storyai.identity.portone.api-key:}") String apiKey,
                           @Value("${storyai.identity.portone.api-secret:}") String apiSecret,
                           @Value("${storyai.identity.hash-key:}") String hashKey) {
        this(portOne, repo, required, impCode, apiKey, apiSecret, hashKey, () -> LocalDate.now(KST));
    }

    IdentityService(PortOneApi portOne, IdentityRecordRepository repo, boolean required, String impCode,
                    String apiKey, String apiSecret, String hashKey, Supplier<LocalDate> today) {
        this.portOne = portOne;
        this.repo = repo;
        this.required = required;
        this.impCode = impCode == null ? "" : impCode.trim();
        String secret = apiSecret == null ? "" : apiSecret.trim();
        this.keysSet = !this.impCode.isBlank() && apiKey != null && !apiKey.isBlank() && !secret.isBlank();
        // CI 를 감싸는 열쇠. 따로 정하지 않았으면 포트원 비밀 값을 쓴다(바뀌면 예전 기록과 견줄 수 없으니 따로 정해 두길 권한다).
        this.hashKey = hashKey != null && !hashKey.isBlank() ? hashKey.trim() : secret;
        this.today = today;
    }

    public boolean required() {
        return required;
    }

    /** 포트원 값 세 가지가 모두 들어 있는지. */
    public boolean configured() {
        return keysSet;
    }

    /** 화면이 알아야 할 것. 가맹점 식별코드는 브라우저에 주게 되어 있는 공개 값이다. */
    public Map<String, Object> config() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("required", required);
        m.put("configured", keysSet);
        m.put("impCode", required && keysSet ? impCode : null);
        return m;
    }

    public Optional<IdentityRecord> find(String service, String accountKey) {
        if (accountKey == null || accountKey.isBlank()) {
            return Optional.empty();
        }
        return repo.findByServiceAndAccountKey(service, accountKey);
    }

    /** 홈페이지: 로그인했는데 아직 본인인증을 하지 않아 결제를 막아야 하는지. 스위치가 꺼져 있으면 늘 false. */
    public boolean siteMustVerify(Authentication auth) {
        if (!required) {
            return false;
        }
        String key = LoginIdentity.identityOf(auth);
        return key != null && find(SITE, key).isEmpty();
    }

    /** 포트원에서 인증 결과를 확인하고 기록한다. 같은 계정이 다시 하면 기록을 새로 고친다. */
    public Result verify(String service, String accountKey, String impUid) {
        if (!required || !keysSet) {
            throw new IdentityException(IdentityException.Reason.OFF, "본인인증이 아직 준비되지 않았습니다.");
        }
        if (accountKey == null || accountKey.isBlank()) {
            throw new IdentityException(IdentityException.Reason.FAILED, "계정을 확인할 수 없습니다.");
        }
        JsonNode r;
        try {
            r = portOne.certification(impUid);
        } catch (RuntimeException e) {
            throw new IdentityException(IdentityException.Reason.FAILED, "본인인증을 확인하지 못했습니다. 다시 해 주세요.");
        }
        String ci = r.path("unique_key").asText("");
        LocalDate birth = birthOf(r);
        if (!r.path("certified").asBoolean(false) || ci.isBlank() || birth == null) {
            throw new IdentityException(IdentityException.Reason.FAILED, "본인인증이 끝나지 않았습니다. 다시 해 주세요.");
        }
        int age = Period.between(birth, today.get()).getYears();
        if (age < 14) {
            throw new IdentityException(IdentityException.Reason.UNDER14, "만 14세 미만은 가입할 수 없습니다. 보호자가 본인인증을 해 주세요.");
        }
        String hash = hash(ci);
        Optional<IdentityRecord> same = repo.findByServiceAndCiHash(service, hash);
        if (same.isPresent() && !same.get().getAccountKey().equals(accountKey)) {
            throw new IdentityException(IdentityException.Reason.DUPLICATE, "이미 가입된 분입니다.", same.get().getAccountKey());
        }
        IdentityRecord rec = same.orElseGet(() -> repo.findByServiceAndAccountKey(service, accountKey)
                .orElseGet(() -> new IdentityRecord(service, accountKey)));
        rec.setCiHash(hash);
        rec.setBirthYear(birth.getYear());
        rec.setAdult(age >= 19);
        rec.setVerifiedAt(LocalDateTime.now(KST));
        repo.save(rec);
        return new Result(rec.isAdult(), rec.getBirthYear(), rec.getVerifiedAt());
    }

    /** birthday("YYYY-MM-DD") 를 먼저 보고, 없으면 birth(유닉스 초). */
    private static LocalDate birthOf(JsonNode r) {
        String s = r.path("birthday").asText("");
        try {
            if (s.matches("^\\d{4}-\\d{2}-\\d{2}$")) {
                return LocalDate.parse(s);
            }
            if (s.matches("^\\d{8}$")) {
                return LocalDate.of(Integer.parseInt(s.substring(0, 4)), Integer.parseInt(s.substring(4, 6)), Integer.parseInt(s.substring(6, 8)));
            }
            if (r.path("birth").isNumber()) {
                return Instant.ofEpochSecond(r.path("birth").asLong()).atZone(KST).toLocalDate();
            }
        } catch (Exception e) {
            return null;
        }
        return null;
    }

    String hash(String ci) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(hashKey.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(ci.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("본인인증 값을 처리하지 못했습니다.");
        }
    }

    /** 계정 이름을 가려서 보여 준다: ab***@gmail.com, ab*** */
    public static String mask(String account) {
        if (account == null || account.isBlank()) {
            return "";
        }
        int at = account.indexOf('@');
        String head = at > 0 ? account.substring(0, at) : account;
        String tail = at > 0 ? account.substring(at) : "";
        int colon = head.indexOf(':');
        if (at < 0 && colon > 0) { // kakao:1234567 꼴
            return head.substring(0, colon + 1) + head.substring(colon + 1, Math.min(head.length(), colon + 3)) + "***";
        }
        return head.substring(0, Math.min(2, head.length())) + "***" + tail;
    }
}
