package dev.saurabh.fulfillment.domain;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "order_lines")
public class OrderLine {
    @Id public UUID id;
    @Column(name = "order_id", nullable = false) public UUID orderId;
    @Column(nullable = false, length = 80) public String sku;
    @Column(nullable = false) public int quantity;
    @Column(name = "reserved_quantity", nullable = false) public int reservedQuantity;

    protected OrderLine() {}

    public OrderLine(UUID id, UUID orderId, String sku, int quantity) {
        this.id = id; this.orderId = orderId; this.sku = sku; this.quantity = quantity;
    }
}
