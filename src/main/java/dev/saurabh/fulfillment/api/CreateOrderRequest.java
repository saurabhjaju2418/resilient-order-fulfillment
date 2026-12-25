package dev.saurabh.fulfillment.api;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;

public record CreateOrderRequest(
        @NotBlank(message = "externalRef is required") @Size(max = 100) String externalRef,
        @NotBlank(message = "customerRef is required") @Size(max = 100) String customerRef,
        @NotEmpty(message = "at least one line is required") @Size(max = 100) List<@Valid Line> lines) {
    public record Line(
            @NotBlank(message = "sku is required") @Size(max = 80) String sku,
            @Min(value = 1, message = "quantity must be at least 1")
            @Max(value = 10000, message = "quantity must be at most 10000") int quantity) {}
}
