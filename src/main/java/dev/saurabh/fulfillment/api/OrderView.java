package dev.saurabh.fulfillment.api;

import dev.saurabh.fulfillment.domain.FulfillmentOrder;
import dev.saurabh.fulfillment.domain.OrderLine;
import dev.saurabh.fulfillment.domain.OrderStatus;
import dev.saurabh.fulfillment.domain.OutboxEvent;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record OrderView(UUID id, String externalRef, String customerRef, OrderStatus status,
                        List<OrderStatus> allowedNext, long version,
                        Instant createdAt, Instant updatedAt, List<LineView> lines) {
    public record LineView(String sku, int quantity, int reservedQuantity) {}

    public record EventView(UUID id, UUID aggregateId, String eventType, String payload,
                            Instant createdAt, Instant publishedAt) {
        public static EventView of(OutboxEvent e) {
            return new EventView(e.id, e.aggregateId, e.eventType, e.payload, e.createdAt, e.publishedAt);
        }
    }

    public static OrderView of(FulfillmentOrder o, List<OrderLine> lines) {
        return new OrderView(o.id, o.externalRef, o.customerRef, o.status,
                o.status.allowedNext().stream().sorted().toList(), o.version,
                o.createdAt, o.updatedAt,
                lines.stream().map(l -> new LineView(l.sku, l.quantity, l.reservedQuantity)).toList());
    }
}
