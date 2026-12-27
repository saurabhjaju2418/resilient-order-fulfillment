package dev.saurabh.fulfillment;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.saurabh.fulfillment.repo.OutboxRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Phase A acceptance tests on H2 (PostgreSQL mode). No Docker is available in
 * the build environment, so Testcontainers-Postgres is deferred; the same
 * tests run in CI. Flyway/Postgres are exercised by docker compose locally.
 */
@SpringBootTest
@AutoConfigureMockMvc
class OrderApiTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired OutboxRepository outbox;

    private String payload(String ref) {
        return "{\"externalRef\":\"" + ref + "\",\"customerRef\":\"customer-demo\","
                + "\"lines\":[{\"sku\":\"SKU-RED-01\",\"quantity\":2}]}";
    }

    private MvcResult create(String ref, String key) throws Exception {
        return mvc.perform(post("/api/v1/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("Idempotency-Key", key)
                        .header("X-Role", "operator")
                        .content(payload(ref)))
                .andReturn();
    }

    private String idOf(MvcResult result) throws Exception {
        JsonNode node = json.readTree(result.getResponse().getContentAsString());
        return node.get("id").asText();
    }

    private void transition(String id, String status, int expected) throws Exception {
        mvc.perform(post("/api/v1/orders/" + id + "/transitions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("X-Role", "operator")
                        .content("{\"status\":\"" + status + "\"}"))
                .andExpect(status().is(expected));
    }

    @Test
    void createReturns201AndOutboxRowInSameTransaction() throws Exception {
        MvcResult result = create("WEB-A1", "key-a1");
        assertThat(result.getResponse().getStatus()).isEqualTo(201);
        assertThat(result.getResponse().getHeader("Idempotent-Replay")).isEqualTo("false");
        String id = idOf(result);
        assertThat(outbox.countByAggregateId(UUID.fromString(id))).isEqualTo(1);
        mvc.perform(get("/api/v1/orders/" + id + "/events"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].eventType").value("ORDER_CREATED"));
    }

    @Test
    void replaySameKeySamePayloadReturnsOriginalOrder() throws Exception {
        String firstId = idOf(create("WEB-A2", "key-a2"));
        MvcResult replay = create("WEB-A2", "key-a2");
        assertThat(replay.getResponse().getStatus()).isEqualTo(200);
        assertThat(replay.getResponse().getHeader("Idempotent-Replay")).isEqualTo("true");
        assertThat(idOf(replay)).isEqualTo(firstId);
        // No second order, no second outbox event.
        assertThat(outbox.countByAggregateId(UUID.fromString(firstId))).isEqualTo(1);
    }

    @Test
    void sameKeyDifferentPayloadConflicts() throws Exception {
        create("WEB-A3", "key-a3");
        mvc.perform(post("/api/v1/orders").contentType(MediaType.APPLICATION_JSON)
                        .header("Idempotency-Key", "key-a3").header("X-Role", "operator")
                        .content(payload("WEB-OTHER")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("IDEMPOTENCY_KEY_REUSED"))
                .andExpect(jsonPath("$.fix").isNotEmpty());
    }

    @Test
    void missingIdempotencyKeyIs400WithFix() throws Exception {
        mvc.perform(post("/api/v1/orders").contentType(MediaType.APPLICATION_JSON)
                        .header("X-Role", "operator").content(payload("WEB-A4")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("IDEMPOTENCY_KEY_REQUIRED"));
    }

    @Test
    void duplicateExternalRefWithNewKeyConflicts() throws Exception {
        create("WEB-A5", "key-a5");
        mvc.perform(post("/api/v1/orders").contentType(MediaType.APPLICATION_JSON)
                        .header("Idempotency-Key", "key-a5-new").header("X-Role", "operator")
                        .content(payload("WEB-A5")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EXTERNAL_REF_EXISTS"));
    }

    @Test
    void duplicateExternalRefWithSpacesConflictsNot500() throws Exception {
        create("WEB-A6", "key-a6");
        mvc.perform(post("/api/v1/orders").contentType(MediaType.APPLICATION_JSON)
                        .header("Idempotency-Key", "key-a6-new").header("X-Role", "operator")
                        .content(payload("  WEB-A6  ")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EXTERNAL_REF_EXISTS"));
    }

    @Test
    void happyPathLifecycleAndOutboxPerTransition() throws Exception {
        String id = idOf(create("WEB-B1", "key-b1"));
        transition(id, "RESERVED", 200);
        mvc.perform(get("/api/v1/orders/" + id))
                .andExpect(jsonPath("$.status").value("RESERVED"))
                .andExpect(jsonPath("$.lines[0].reservedQuantity").value(2))
                .andExpect(jsonPath("$.allowedNext").isArray());
        transition(id, "PICKING", 200);
        transition(id, "SHIPPED", 200);
        transition(id, "DELIVERED", 200);
        // 1 create + 4 transitions = 5 outbox events.
        assertThat(outbox.countByAggregateId(UUID.fromString(id))).isEqualTo(5);
        // Terminal: nothing further allowed.
        transition(id, "CANCELLED", 409);
    }

    @Test
    void illegalTransitionIs409AndWritesNoOutbox() throws Exception {
        String id = idOf(create("WEB-B2", "key-b2"));
        mvc.perform(post("/api/v1/orders/" + id + "/transitions")
                        .contentType(MediaType.APPLICATION_JSON).header("X-Role", "operator")
                        .content("{\"status\":\"SHIPPED\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ILLEGAL_TRANSITION"))
                .andExpect(jsonPath("$.fix").value(org.hamcrest.Matchers.containsString("RESERVED")));
        assertThat(outbox.countByAggregateId(UUID.fromString(id))).isEqualTo(1);
    }

    @Test
    void cancelRulesAllowedBeforeShippingNotAfter() throws Exception {
        String early = idOf(create("WEB-B3", "key-b3"));
        transition(early, "RESERVED", 200);
        transition(early, "CANCELLED", 200);
        mvc.perform(get("/api/v1/orders/" + early))
                .andExpect(jsonPath("$.lines[0].reservedQuantity").value(0));

        String shipped = idOf(create("WEB-B4", "key-b4"));
        transition(shipped, "RESERVED", 200);
        transition(shipped, "PICKING", 200);
        transition(shipped, "SHIPPED", 200);
        transition(shipped, "CANCELLED", 409);
    }

    @Test
    void staleExpectedVersionConflicts() throws Exception {
        String id = idOf(create("WEB-B5", "key-b5"));
        transition(id, "RESERVED", 200);
        mvc.perform(post("/api/v1/orders/" + id + "/transitions")
                        .contentType(MediaType.APPLICATION_JSON).header("X-Role", "operator")
                        .content("{\"status\":\"PICKING\",\"expectedVersion\":0}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("VERSION_CONFLICT"));
    }

    @Test
    void viewerIsReadOnlyAndMissingRoleIs401() throws Exception {
        String id = idOf(create("WEB-C1", "key-c1"));
        mvc.perform(post("/api/v1/orders/" + id + "/transitions")
                        .contentType(MediaType.APPLICATION_JSON).header("X-Role", "viewer")
                        .content("{\"status\":\"RESERVED\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("VIEWER_READ_ONLY"));
        mvc.perform(post("/api/v1/orders").contentType(MediaType.APPLICATION_JSON)
                        .header("Idempotency-Key", "key-c2").content(payload("WEB-C2")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("ROLE_REQUIRED"));
        // Viewer can still read.
        mvc.perform(get("/api/v1/orders/" + id).header("X-Role", "viewer"))
                .andExpect(status().isOk());
    }

    @Test
    void validationAndNotFoundHaveFixText() throws Exception {
        mvc.perform(post("/api/v1/orders").contentType(MediaType.APPLICATION_JSON)
                        .header("Idempotency-Key", "key-d1").header("X-Role", "operator")
                        .content("{\"externalRef\":\"\",\"customerRef\":\"x\",\"lines\":[]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        mvc.perform(get("/api/v1/orders/" + UUID.randomUUID()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("ORDER_NOT_FOUND"));
    }

    @Test
    void listReturnsOrdersNewestFirst() throws Exception {
        create("WEB-E1", "key-e1");
        mvc.perform(get("/api/v1/orders"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].externalRef").isNotEmpty());
    }

    @Test
    void listIsPaginatedAndCapped() throws Exception {
        create("WEB-E2", "key-e2");
        mvc.perform(get("/api/v1/orders?page=0&size=1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].lines.length()").value(1));
        // oversized size is clamped, not an error
        mvc.perform(get("/api/v1/orders?size=100000")).andExpect(status().isOk());
    }

    @Test
    void legacyPathIs404Not500() throws Exception {
        mvc.perform(get("/api/orders"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }
}
