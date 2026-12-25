package dev.saurabh.fulfillment.service;

import dev.saurabh.fulfillment.api.CreateOrderRequest;
import dev.saurabh.fulfillment.api.OrderView;
import dev.saurabh.fulfillment.domain.*;
import dev.saurabh.fulfillment.repo.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class OrderService {
    private final OrderRepository orders;
    private final OrderLineRepository lines;
    private final IdempotencyRepository idempotency;
    private final OutboxRepository outbox;

    public OrderService(OrderRepository orders, OrderLineRepository lines,
                        IdempotencyRepository idempotency, OutboxRepository outbox) {
        this.orders = orders; this.lines = lines;
        this.idempotency = idempotency; this.outbox = outbox;
    }

    public record CreateResult(OrderView view, boolean replay) {}

    /**
     * Idempotent create: same key + same payload returns the original order
     * (replay=true); same key + different payload is a 409 conflict.
     * Order, lines, idempotency record and outbox event commit together.
     */
    @Transactional
    public CreateResult create(CreateOrderRequest request, String key) {
        if (key == null || key.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "IDEMPOTENCY_KEY_REQUIRED",
                    "Idempotency-Key header is required.",
                    "Send a unique Idempotency-Key header, and reuse the same key when retrying the same order.");
        }
        if (key.length() > 128) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "IDEMPOTENCY_KEY_TOO_LONG",
                    "Idempotency-Key must be at most 128 characters.",
                    "Shorten the Idempotency-Key to 128 characters or fewer.");
        }
        String hash = hash(request);
        var existing = idempotency.findById(key);
        if (existing.isPresent()) {
            if (!existing.get().requestHash.equals(hash)) {
                throw new ApiException(HttpStatus.CONFLICT, "IDEMPOTENCY_KEY_REUSED",
                        "This Idempotency-Key was already used for a different order payload.",
                        "Use a new Idempotency-Key for a new order, or resend the exact original payload to get the original order.");
            }
            return new CreateResult(get(existing.get().responseOrderId), true);
        }
        if (orders.existsByExternalRef(request.externalRef().trim())) {
            throw new ApiException(HttpStatus.CONFLICT, "EXTERNAL_REF_EXISTS",
                    "An order with externalRef '" + request.externalRef() + "' already exists.",
                    "Use a different externalRef, or fetch the existing order instead of creating a duplicate.");
        }
        Instant now = Instant.now();
        FulfillmentOrder order = new FulfillmentOrder(UUID.randomUUID(),
                request.externalRef().trim(), request.customerRef().trim(), now);
        orders.save(order);
        List<OrderLine> savedLines = request.lines().stream()
                .map(l -> lines.save(new OrderLine(UUID.randomUUID(), order.id, l.sku().trim(), l.quantity())))
                .toList();
        idempotency.save(new IdempotencyRecord(key, hash, order.id, now));
        outbox.save(new OutboxEvent(UUID.randomUUID(), order.id, "ORDER_CREATED",
                "{\"orderId\":\"" + order.id + "\",\"externalRef\":\"" + escape(order.externalRef)
                        + "\",\"status\":\"RECEIVED\"}", now));
        return new CreateResult(OrderView.of(order, savedLines), false);
    }

    @Transactional(readOnly = true)
    public OrderView get(UUID id) {
        FulfillmentOrder order = orders.findById(id).orElseThrow(() -> notFound(id));
        return OrderView.of(order, lines.findByOrderIdOrderBySkuAsc(id));
    }

    /** Backward-compatible capped list: same JSON array shape as before.
     *  No params = first page, max 100. ?page=0&size=20 pages through;
     *  size clamped to 1..100, page to >= 0. Lines for the whole page come
     *  from ONE query (no per-order N+1). */
    @Transactional(readOnly = true)
    public List<OrderView> list(int page, int size) {
        int p = Math.max(0, page);
        int s = Math.max(1, Math.min(size, 100));
        List<FulfillmentOrder> rows =
                orders.findAllByOrderByCreatedAtDesc(PageRequest.of(p, s)).getContent();
        if (rows.isEmpty()) return List.of();
        var linesByOrder = lines.findByOrderIdInOrderBySkuAsc(
                        rows.stream().map(o -> o.id).toList()).stream()
                .collect(Collectors.groupingBy(l -> l.orderId));
        return rows.stream()
                .map(o -> OrderView.of(o, linesByOrder.getOrDefault(o.id, List.of())))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<OrderView> list() { return list(0, 100); }

    @Transactional(readOnly = true)
    public List<OrderView.EventView> events(UUID id) {
        if (!orders.existsById(id)) throw notFound(id);
        return outbox.findByAggregateIdOrderByCreatedAtAsc(id).stream()
                .map(OrderView.EventView::of).toList();
    }

    /**
     * Guarded transition. Optional expectedVersion gives the caller an
     * optimistic-concurrency check on top of JPA @Version.
     */
    @Transactional
    public OrderView transition(UUID id, OrderStatus next, Long expectedVersion) {
        if (next == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "STATUS_REQUIRED",
                    "Transition status is required.",
                    "Send {\"status\":\"RESERVED\"} (or another allowed next status).");
        }
        FulfillmentOrder order = orders.findById(id).orElseThrow(() -> notFound(id));
        if (expectedVersion != null && expectedVersion != order.version) {
            throw new ApiException(HttpStatus.CONFLICT, "VERSION_CONFLICT",
                    "Order was changed by someone else (expected version " + expectedVersion
                            + ", current version " + order.version + ").",
                    "Reload the order to see its current status, then retry the transition.");
        }
        if (!order.status.canTransitionTo(next)) {
            String allowed = order.status.allowedNext().isEmpty()
                    ? "none — this order is finished"
                    : order.status.allowedNext().stream().map(Enum::name).sorted()
                            .collect(Collectors.joining(", "));
            throw new ApiException(HttpStatus.CONFLICT, "ILLEGAL_TRANSITION",
                    "Cannot move order from " + order.status + " to " + next + ".",
                    "Allowed next status from " + order.status + ": " + allowed + ".");
        }
        OrderStatus from = order.status;
        order.status = next;
        order.updatedAt = Instant.now();
        orders.save(order);
        List<OrderLine> orderLines = lines.findByOrderIdOrderBySkuAsc(id);
        if (next == OrderStatus.RESERVED) {
            orderLines.forEach(l -> { l.reservedQuantity = l.quantity; lines.save(l); });
        }
        if (next == OrderStatus.CANCELLED) {
            orderLines.forEach(l -> { l.reservedQuantity = 0; lines.save(l); });
        }
        outbox.save(new OutboxEvent(UUID.randomUUID(), order.id, "ORDER_STATUS_CHANGED",
                "{\"orderId\":\"" + order.id + "\",\"from\":\"" + from + "\",\"to\":\"" + next + "\"}",
                Instant.now()));
        return OrderView.of(order, orderLines);
    }

    private ApiException notFound(UUID id) {
        return new ApiException(HttpStatus.NOT_FOUND, "ORDER_NOT_FOUND",
                "No order with id " + id + ".",
                "Check the order id, or list orders with GET /api/v1/orders.");
    }

    private String hash(CreateOrderRequest r) {
        String canonical = r.externalRef().trim() + "|" + r.customerRef().trim() + "|"
                + r.lines().stream().map(l -> l.sku().trim() + ":" + l.quantity())
                        .sorted().collect(Collectors.joining(","));
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(canonical.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private String escape(String s) {
        StringBuilder out = new StringBuilder();
        for (char c : s.toCharArray()) {
            switch (c) {
                case '\\' -> out.append("\\\\");
                case '"' -> out.append("\\\"");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                default -> { if (c < 0x20) out.append(String.format("\\u%04x", (int) c)); else out.append(c); }
            }
        }
        return out.toString();
    }
}
