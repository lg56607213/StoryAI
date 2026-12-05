package com.storyai.backend.identity;

/** 본인인증이 되지 않은 까닭. */
public class IdentityException extends RuntimeException {

    public enum Reason { OFF, FAILED, UNDER14, DUPLICATE }

    private final Reason reason;
    private final String existingAccount;

    public IdentityException(Reason reason, String message) {
        this(reason, message, null);
    }

    public IdentityException(Reason reason, String message, String existingAccount) {
        super(message);
        this.reason = reason;
        this.existingAccount = existingAccount;
    }

    public Reason reason() {
        return reason;
    }

    /** DUPLICATE 일 때: 이미 인증해 둔 계정(가려서 보여 줄 것). */
    public String existingAccount() {
        return existingAccount;
    }
}
