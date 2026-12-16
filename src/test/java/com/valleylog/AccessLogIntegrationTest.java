package com.valleylog;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class AccessLogIntegrationTest {

    @Autowired MockMvcTester mvc;
    @Autowired JsonMapper json;
    @Autowired JdbcClient jdbc;
    @Autowired AccessLog accessLog;

    private UUID farmId;
    private String token;

    record Row(String kind, String client, String detail) {}

    @BeforeEach
    void createFarm() {
        var created = mvc.post().uri("/api/farms").header("CF-Connecting-IP", "9.8.0.1").exchange();
        JsonNode body = json.readTree(created.getResponse().getContentAsByteArray());
        farmId = UUID.fromString(body.get("farmId").asString());
        token = body.get("ingestToken").asString();
    }

    private List<Row> rows() {
        return jdbc.sql("SELECT kind, client, detail FROM access_log WHERE farm_id = ? ORDER BY id").param(farmId)
                .query(Row.class).list();
    }

    private MvcTestResult sync(String client, String bearer) {
        return mvc.put().uri("/api/ingest/snapshot").contentType(MediaType.APPLICATION_JSON)
                .header("CF-Connecting-IP", client).header("Authorization", "Bearer " + bearer)
                .content("""
                        {"date": {"year": 1, "season": "spring", "day": 3}, "museumDonations": [],
                         "farmers": [{"uniqueId": 42, "name": "A", "host": true, "money": 1, "totalMoneyEarned": 1,
                          "fishCaught": {}, "friendshipPoints": {}, "recipesCooked": {}, "cookingRecipesKnown": []}]}
                        """).exchange();
    }

    @Test
    void recordsSyncsOnlyWhenTheAddressChanges() {
        assertThat(sync("9.8.0.1", token)).hasStatusOk();
        assertThat(sync("9.8.0.1", token)).hasStatusOk();
        assertThat(sync("9.8.0.2", token)).hasStatusOk();
        assertThat(mvc.get().uri("/api/farms/{id}", farmId)).hasStatusOk();
        assertThat(rows()).containsExactly(
                new Row("FARM_CREATED", "9.8.0.1", null),
                new Row("SYNC_ADDRESS", "9.8.0.1", null),
                new Row("SYNC_ADDRESS", "9.8.0.2", "9.8.0.1"));
    }

    private void download(String client, String installId) {
        var request = new MockHttpServletRequest();
        request.addHeader("CF-Connecting-IP", client);
        request.setRemoteAddr("127.0.0.1");
        accessLog.modDownloaded(farmId, request, installId);
    }

    @Test
    void recordsTheFirstDownloadWithTheFarm() {
        download("9.8.0.1", "VL-1");
        download("9.8.0.1", "VL-2");
        assertThat(rows()).containsExactly(
                new Row("FARM_CREATED", "9.8.0.1", "VL-1"),
                new Row("MOD_DOWNLOADED", "9.8.0.1", "VL-2"));
    }

    @Test
    void recordsADownloadFromElsewhereOrLaterOnItsOwn() {
        download("9.8.0.2", "VL-1");
        jdbc.sql("UPDATE access_log SET at = now() - interval '2 minutes' WHERE farm_id = ?").param(farmId).update();
        download("9.8.0.1", "VL-2");
        assertThat(rows()).containsExactly(
                new Row("FARM_CREATED", "9.8.0.1", null),
                new Row("MOD_DOWNLOADED", "9.8.0.2", "VL-1"),
                new Row("MOD_DOWNLOADED", "9.8.0.1", "VL-2"));
    }

    @Test
    void recordsRefusalsOncePerVisitorWithoutTheKey() {
        for (int i = 0; i < 3; i++) {
            assertThat(sync("9.8.1.1", "vl_guess" + i)).hasStatus(HttpStatus.UNAUTHORIZED);
        }
        assertThat(jdbc.sql("SELECT kind, client, detail FROM access_log WHERE client = '9.8.1.1'").query(Row.class).list())
                .containsExactly(new Row("KEY_REJECTED", "9.8.1.1", "PUT /api/ingest/snapshot"));
    }

    @Test
    void forgetsAfterThirtyDays() {
        sync("9.8.0.1", token);
        jdbc.sql("UPDATE access_log SET at = now() - interval '31 days' WHERE farm_id = ? AND kind = 'FARM_CREATED'").param(farmId).update();
        jdbc.sql("UPDATE access_log SET at = now() - interval '29 days' WHERE farm_id = ? AND kind = 'SYNC_ADDRESS'").param(farmId).update();
        accessLog.deleteOld();
        assertThat(rows()).extracting(Row::kind).containsExactly("SYNC_ADDRESS");
    }

    @Test
    void aFailingLogDoesNotFailTheRequest() {
        jdbc.sql("ALTER TABLE access_log RENAME TO access_log_away").update();
        try {
            assertThat(sync("9.8.0.9", token)).hasStatusOk();
            assertThat(sync("9.8.2.1", "vl_wrong")).hasStatus(HttpStatus.UNAUTHORIZED);
        } finally {
            jdbc.sql("ALTER TABLE access_log_away RENAME TO access_log").update();
        }
    }
}
