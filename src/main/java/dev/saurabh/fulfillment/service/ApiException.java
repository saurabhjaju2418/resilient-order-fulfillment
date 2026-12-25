package dev.saurabh.fulfillment.service;

import org.springframework.http.HttpStatus;

/** Error with a plain-English fix the caller can act on. */
public class ApiException extends RuntimeException {
    public final HttpStatus status;
    public final String code;
    public final String fix;

    public ApiException(HttpStatus status, String code, String message, String fix) {
        super(message); this.status = status; this.code = code; this.fix = fix;
    }
}
