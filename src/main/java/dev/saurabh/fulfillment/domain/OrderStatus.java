package dev.saurabh.fulfillment.domain;

import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

/** Explicit lifecycle graph. DELIVERED and CANCELLED are terminal. */
public enum OrderStatus {
    RECEIVED, RESERVED, PICKING, SHIPPED, DELIVERED, CANCELLED;

    private static final Map<OrderStatus, Set<OrderStatus>> ALLOWED = Map.of(
            RECEIVED, EnumSet.of(RESERVED, CANCELLED),
            RESERVED, EnumSet.of(PICKING, CANCELLED),
            PICKING, EnumSet.of(SHIPPED, CANCELLED),
            SHIPPED, EnumSet.of(DELIVERED),
            DELIVERED, EnumSet.noneOf(OrderStatus.class),
            CANCELLED, EnumSet.noneOf(OrderStatus.class));

    public boolean canTransitionTo(OrderStatus next) {
        return next != null && ALLOWED.get(this).contains(next);
    }

    public Set<OrderStatus> allowedNext() {
        return ALLOWED.get(this);
    }

    public boolean isTerminal() {
        return this == DELIVERED || this == CANCELLED;
    }
}
