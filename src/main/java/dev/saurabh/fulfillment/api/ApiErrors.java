package dev.saurabh.fulfillment.api;

import dev.saurabh.fulfillment.service.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.Map;
import java.util.stream.Collectors;

/** Every error says what happened and how to fix it. */
@RestControllerAdvice
public class ApiErrors {

    @ExceptionHandler(ApiException.class)
    ResponseEntity<Map<String, String>> api(ApiException e) {
        return ResponseEntity.status(e.status)
                .body(Map.of("code", e.code, "message", e.getMessage(), "fix", e.fix));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<Map<String, String>> validation(MethodArgumentNotValidException e) {
        String detail = e.getBindingResult().getFieldErrors().stream()
                .map(f -> f.getField() + ": " + f.getDefaultMessage())
                .collect(Collectors.joining("; "));
        return ResponseEntity.badRequest().body(Map.of(
                "code", "VALIDATION_FAILED",
                "message", "Request fields are invalid: " + detail,
                "fix", "Correct the named fields and send the request again. Nothing was saved."));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    ResponseEntity<Map<String, String>> unreadable(Exception e) {
        return ResponseEntity.badRequest().body(Map.of(
                "code", "BAD_REQUEST_BODY",
                "message", "Request body or id could not be read.",
                "fix", "Send valid JSON. For transitions use a known status: RECEIVED, RESERVED, PICKING, SHIPPED, DELIVERED, CANCELLED."));
    }

    /** Unknown paths (e.g. legacy /api/orders) are 404, not 500: the
     *  catch-all below must not swallow Spring's no-resource signal. */
    @ExceptionHandler(NoResourceFoundException.class)
    ResponseEntity<Map<String, String>> notFound(NoResourceFoundException e) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
                "code", "NOT_FOUND",
                "message", "No such endpoint: /" + e.getResourcePath(),
                "fix", "Use the versioned API, e.g. GET /api/v1/orders."));
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<Map<String, String>> unexpected(Exception e) {
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                "code", "INTERNAL_ERROR",
                "message", "Something failed on the server. The change was rolled back.",
                "fix", "Retry safely: order creation is idempotent with the same Idempotency-Key."));
    }
}
