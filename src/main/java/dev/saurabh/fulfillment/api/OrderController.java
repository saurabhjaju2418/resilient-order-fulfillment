package dev.saurabh.fulfillment.api;

import dev.saurabh.fulfillment.domain.OrderStatus;
import dev.saurabh.fulfillment.service.ApiException;
import dev.saurabh.fulfillment.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * API v1. Reads are open for the demo console. Mutations need an operator
 * role header: X-Role: operator (viewer is read-only, missing role is 401).
 * This is demo RBAC, not production authentication — see README boundaries.
 * If the API_KEY environment variable is set, writes also need a matching
 * X-Api-Key header (ApiKeyRateLimitFilter); unset = demo behaviour unchanged.
 */
@RestController
@RequestMapping("/api/v1/orders")
@Tag(name = "Orders", description = "Idempotent order creation, guarded lifecycle transitions, transactional outbox")
public class OrderController {
    private final OrderService service;

    public OrderController(OrderService service) { this.service = service; }

    @PostMapping
    @Operation(summary = "Create an order (idempotent). Same Idempotency-Key + same payload replays the original order with 200 and Idempotent-Replay: true; first create is 201.")
    public ResponseEntity<OrderView> create(@Valid @RequestBody CreateOrderRequest request,
            @RequestHeader(value = "Idempotency-Key", required = false) String key,
            @RequestHeader(value = "X-Role", required = false) String role) {
        requireOperator(role);
        OrderService.CreateResult result = service.create(request, key);
        return ResponseEntity.status(result.replay() ? HttpStatus.OK : HttpStatus.CREATED)
                .header("Idempotent-Replay", Boolean.toString(result.replay()))
                .body(result.view());
    }

    @GetMapping
    @Operation(summary = "List orders, newest first. Optional ?page=0&size=20 (size capped at 100; no params = first 100, same array shape as before)")
    public List<OrderView> list(@RequestParam(defaultValue = "0") int page,
                                @RequestParam(defaultValue = "100") int size) {
        return service.list(page, size);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get one order with its lines and allowed next statuses")
    public OrderView get(@PathVariable UUID id) { return service.get(id); }

    @GetMapping("/{id}/events")
    @Operation(summary = "Outbox events recorded for this order, oldest first")
    public List<OrderView.EventView> events(@PathVariable UUID id) { return service.events(id); }

    @PostMapping("/{id}/transitions")
    @Operation(summary = "Move an order to an allowed next status; writes an outbox event in the same transaction")
    public OrderView transition(@PathVariable UUID id, @RequestBody TransitionRequest request,
            @RequestHeader(value = "X-Role", required = false) String role) {
        requireOperator(role);
        return service.transition(id, request.status(), request.expectedVersion());
    }

    public record TransitionRequest(OrderStatus status, Long expectedVersion) {}

    static void requireOperator(String role) {
        if (role == null || role.isBlank()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "ROLE_REQUIRED",
                    "No role supplied for a change operation.",
                    "Send header X-Role: operator to make changes. Viewers can read without it.");
        }
        if (!role.trim().equalsIgnoreCase("operator")) {
            throw new ApiException(HttpStatus.FORBIDDEN, "VIEWER_READ_ONLY",
                    "Role '" + role.trim() + "' is read-only.",
                    "Switch to the operator role to create orders or change status. Viewing still works.");
        }
    }
}
