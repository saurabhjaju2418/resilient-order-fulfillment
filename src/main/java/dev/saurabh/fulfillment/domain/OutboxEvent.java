package dev.saurabh.fulfillment.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** Written in the same transaction as the order change it describes. */
@Entity
@Table(name = "outbox_events")
public class OutboxEvent {
    @Id public UUID id;
    @Column(name = "aggregate_id", nullable = false) public UUID aggregateId;
    @Column(name = "event_type", nullable = false, length = 80) public String eventType;
    @Column(nullable = false, columnDefinition = "TEXT") public String payload;
    @Column(name = "created_at", nullable = false) public Instant createdAt;
    @Column(name = "published_at") public Instant publishedAt;

    protected OutboxEvent() {}

    public OutboxEvent(UUID id, UUID aggregateId, String eventType, String payload, Instant now) {
        this.id = id; this.aggregateId = aggregateId; this.eventType = eventType;
        this.payload = payload; this.createdAt = now;
    }
}
