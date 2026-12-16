package com.valleylog.mod;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.valleylog.TestcontainersConfiguration;
import com.valleylog.farm.FarmService;
import com.valleylog.farm.FarmService.CreatedFarm;
import com.valleylog.mod.ModErrorController.ModError;

import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(properties = "valleylog.mod-errors.enabled=true")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ModErrorIntegrationTest {

    @Autowired MockMvcTester mvc;
    @Autowired JsonMapper json;
    @Autowired JdbcClient jdbc;
    @Autowired FarmService farms;
    @Autowired ModErrors errors;

    private CreatedFarm farm;

    record Row(String type, String message, String stack, String modVersion, long reports) {}

    @BeforeEach
    void createFarm() {
        farm = farms.create(null);
    }

    private List<Row> rows() {
        return jdbc.sql("SELECT type, message, stack, mod_version, reports FROM mod_errors WHERE farm_id = ? ORDER BY mod_version")
                .param(farm.farmId()).query(Row.class).list();
    }

    private MvcTestResult report(String key, String type, String message, String stack, String version) {
        Map<String, String> body = new LinkedHashMap<>();
        body.put("type", type);
        body.put("message", message);
        body.put("stack", stack);
        body.put("modVersion", version);
        return mvc.post().uri("/api/ingest/errors").contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + key).content(json.writeValueAsString(body)).exchange();
    }

    @Test
    void countsTheSameErrorPerVersionWithoutPathsAndKeys() {
        String stack = "at ValleyLog.SnapshotBuilder.Build() in C:\\Users\\Jane Doe\\mods\\SnapshotBuilder.cs:line 10\nat X() in /home/jane/x.cs";
        assertThat(report(farm.ingestToken(), "System.NullReferenceException", "first", stack, "1.6.0")).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(report(farm.ingestToken(), "System.NullReferenceException", "key " + farm.ingestToken() + "\0 in /Users/jane", stack, "1.6.0"))
                .hasStatus(HttpStatus.NO_CONTENT);
        assertThat(report(farm.ingestToken(), "System.NullReferenceException", null, stack, "1.6.1")).hasStatus(HttpStatus.NO_CONTENT);

        String clean = "at ValleyLog.SnapshotBuilder.Build() in C:\\Users\\…\\mods\\SnapshotBuilder.cs:line 10\nat X() in /home/…/x.cs";
        assertThat(rows()).containsExactly(
                new Row("System.NullReferenceException", "key vl_… in /Users/…", clean, "1.6.0", 2),
                new Row("System.NullReferenceException", null, clean, "1.6.1", 1));
    }

    @Test
    void refusesStrangersAndBrokenReports() {
        assertThat(report("vl_wrong", "System.Exception", null, "s", "1.6.0")).hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(report(farm.ingestToken(), "", null, "s", "1.6.0")).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(report(farm.ingestToken(), "System.Exception", null, "s", null)).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(report(farm.ingestToken(), "System.Exception", null, "s".repeat(8001), "1.6.0")).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(rows()).isEmpty();
    }

    @Test
    void limitsReportsPerFarm() {
        for (int i = 0; i < ModErrorController.MAX_PER_HOUR; i++) {
            assertThat(report(farm.ingestToken(), "System.Exception", null, "same", "1.6.0")).hasStatus(HttpStatus.NO_CONTENT);
        }
        assertThat(report(farm.ingestToken(), "System.Exception", null, "same", "1.6.0")).hasStatus(HttpStatus.TOO_MANY_REQUESTS);
        assertThat(report(farms.create(null).ingestToken(), "System.Exception", null, "same", "1.6.0")).hasStatus(HttpStatus.NO_CONTENT);
    }

    @Test
    void keepsOnlyTheNewestOfAFarmAndForgetsOldOnes() {
        for (int i = 0; i < ModErrors.MAX_PER_FARM + 3; i++) {
            errors.record(farm.farmId(), new ModError("System.Exception", null, "stack " + i, "1.6.0", null, null, null));
        }
        assertThat(rows()).hasSize(ModErrors.MAX_PER_FARM).extracting(Row::stack)
                .contains("stack " + (ModErrors.MAX_PER_FARM + 2)).doesNotContain("stack 0");
        jdbc.sql("UPDATE mod_errors SET last_at = now() - interval '91 days' WHERE farm_id = ? AND stack <> 'stack 20'").param(farm.farmId()).update();
        errors.deleteOld();
        assertThat(rows()).extracting(Row::stack).containsExactly("stack 20");
        farms.delete(farm.farmId());
        assertThat(rows()).isEmpty();
    }
}
