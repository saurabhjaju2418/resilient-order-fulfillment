package dev.saurabh.fulfillment.repo;

import dev.saurabh.fulfillment.domain.FulfillmentOrder;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface OrderRepository extends JpaRepository<FulfillmentOrder, UUID> {
    boolean existsByExternalRef(String externalRef);
    Page<FulfillmentOrder> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
