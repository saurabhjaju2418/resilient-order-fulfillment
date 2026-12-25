package dev.saurabh.fulfillment.repo;

import dev.saurabh.fulfillment.domain.OrderLine;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface OrderLineRepository extends JpaRepository<OrderLine, UUID> {
    List<OrderLine> findByOrderIdOrderBySkuAsc(UUID orderId);
}
