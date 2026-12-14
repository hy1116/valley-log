package com.valleylog.mod;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.valleylog.TestcontainersConfiguration;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ModPackageIntegrationTest {

    @TempDir
    static Path distDir;

    @DynamicPropertySource
    static void modDir(DynamicPropertyRegistry registry) {
        registry.add("valleylog.mod.dist-dir", () -> distDir.toString());
    }

    @Autowired MockMvcTester mvc;
    @Autowired JsonMapper json;

    private String token;
    private String farmId;

    @BeforeEach
    void setUp() throws IOException {
        try (var files = Files.list(distDir)) {
            for (Path p : files.toList()) Files.delete(p);
        }
        var created = mvc.post().uri("/api/farms").contentType(MediaType.APPLICATION_JSON).content("{}").exchange();
        JsonNode body = json.readTree(created.getResponse().getContentAsByteArray());
        token = body.get("ingestToken").asString();
        farmId = body.get("farmId").asString();
    }

    @Test
    void buildsPreconfiguredModPackage() throws IOException {
        writeTemplate(distDir.resolve("ValleyLog 1.0.0.zip"), Map.of(
                "ValleyLog/manifest.json", "{\"UniqueID\":\"ValleyLog.Sync\"}",
                "ValleyLog/ValleyLog.dll", "binary",
                "ValleyLog/config.json", "{\"IngestToken\":\"\"}"));

        MvcTestResult result = download(token);

        assertThat(result).hasStatusOk()
                .hasHeader(HttpHeaders.CACHE_CONTROL, "no-store")
                .hasHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"ValleyLog.zip\"");
        Map<String, String> entries = unzip(result.getResponse().getContentAsByteArray());
        assertThat(entries).containsOnlyKeys("ValleyLog/manifest.json", "ValleyLog/ValleyLog.dll", "ValleyLog/config.json");
        assertThat(entries.get("ValleyLog/ValleyLog.dll")).isEqualTo("binary");

        JsonNode config = json.readTree(entries.get("ValleyLog/config.json"));
        assertThat(config.get("IngestToken").asString()).isEqualTo(token);
        assertThat(config.get("ServerUrl").asString()).isEqualTo("http://localhost");
        assertThat(config.get("Enabled").asBoolean()).isTrue();
        assertThat(config.get("FarmId").asString()).isEqualTo(farmId);
        assertThat(config.get("InstallId").asString())
                .matches("VL-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}")
                .isEqualTo(result.getResponse().getHeader("X-Install-Id"));
        // Every download gets its own install id.
        JsonNode second = json.readTree(unzip(download(token).getResponse().getContentAsByteArray()).get("ValleyLog/config.json"));
        assertThat(second.get("InstallId").asString()).isNotEqualTo(config.get("InstallId").asString());
    }

    @Test
    void usesForwardedHostForServerUrl() throws IOException {
        writeTemplate(distDir.resolve("ValleyLog 1.0.0.zip"), Map.of("ValleyLog/manifest.json", "{}"));

        MvcTestResult result = mvc.post().uri("/api/ingest/mod-package")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .header("X-Forwarded-Proto", "https")
                .header("X-Forwarded-Host", "valleylog.example.com")
                .exchange();

        JsonNode config = json.readTree(unzip(result.getResponse().getContentAsByteArray()).get("ValleyLog/config.json"));
        assertThat(config.get("ServerUrl").asString()).isEqualTo("https://valleylog.example.com");
    }

    @Test
    void unavailableUntilTheModIsBuilt() {
        assertThat(download(token)).hasStatus(HttpStatus.SERVICE_UNAVAILABLE);
        assertThat(mvc.get().uri("/api/mod/update").exchange()).hasStatus(HttpStatus.SERVICE_UNAVAILABLE);
    }

    @Test
    void updateNeedsNoTokenAndKeepsTheInstalledConfig() throws IOException {
        writeTemplate(distDir.resolve("ValleyLog 1.2.0.zip"), Map.of(
                "ValleyLog/manifest.json", "{\"UniqueID\":\"ValleyLog.Sync\",\"Version\":\"1.2.0\"}",
                "ValleyLog/ValleyLog.dll", "binary",
                "ValleyLog/config.json", "{}"));

        MvcTestResult result = mvc.get().uri("/api/mod/update").exchange();

        assertThat(result).hasStatusOk()
                .hasHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"ValleyLog-1.2.0-update.zip\"");
        assertThat(unzip(result.getResponse().getContentAsByteArray())).doesNotContainKey("ValleyLog/config.json");
        assertThat(mvc.get().uri("/api/mod/latest")).hasStatusOk().bodyJson().extractingPath("$.version").isEqualTo("1.2.0");
    }

    @Test
    void requiresIngestToken() {
        assertThat(mvc.post().uri("/api/ingest/mod-package").exchange()).hasStatus(HttpStatus.UNAUTHORIZED);
    }

    private MvcTestResult download(String bearer) {
        return mvc.post().uri("/api/ingest/mod-package").header(HttpHeaders.AUTHORIZATION, "Bearer " + bearer).exchange();
    }

    private static void writeTemplate(Path zip, Map<String, String> entries) throws IOException {
        try (OutputStream file = Files.newOutputStream(zip); var out = new ZipOutputStream(file)) {
            for (var entry : entries.entrySet()) {
                out.putNextEntry(new ZipEntry(entry.getKey()));
                out.write(entry.getValue().getBytes(StandardCharsets.UTF_8));
                out.closeEntry();
            }
        }
    }

    private static Map<String, String> unzip(byte[] zip) throws IOException {
        Map<String, String> entries = new LinkedHashMap<>();
        try (var in = new ZipInputStream(new ByteArrayInputStream(zip))) {
            for (ZipEntry e; (e = in.getNextEntry()) != null; ) {
                entries.put(e.getName(), new String(in.readAllBytes(), StandardCharsets.UTF_8));
            }
        }
        return entries;
    }
}
