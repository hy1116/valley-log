package com.valleylog.mod;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import tools.jackson.databind.json.JsonMapper;

class ModPackageServiceTest {

    @TempDir Path dist;

    private ModPackageService service() {
        return new ModPackageService(new ModProperties(dist, null), JsonMapper.builder().build());
    }

    @Test
    void updateLeavesOutConfigSoTheInstalledOneIsKept() throws IOException {
        writeTemplate(Map.of(
                "ValleyLog/manifest.json", "{\"UniqueID\":\"ValleyLog.Sync\",\"Version\":\"1.2.0\"}",
                "ValleyLog/ValleyLog.dll", "binary",
                "ValleyLog/config.json", "{}"));

        var update = service().update();

        assertThat(update.version()).isEqualTo("1.2.0");
        assertThat(unzip(update.zip())).containsOnlyKeys("ValleyLog/manifest.json", "ValleyLog/ValleyLog.dll");
        assertThat(service().latestVersion()).isEqualTo("1.2.0");
    }

    @Test
    void personalizedPackageStillGetsConfig() throws IOException {
        writeTemplate(Map.of("ValleyLog/manifest.json", "{\"Version\":\"1.2.0\"}", "ValleyLog/ValleyLog.dll", "binary"));

        var modPackage = service().build("https://example.com", "vl_token", UUID.randomUUID());

        assertThat(unzip(modPackage.zip()).get("ValleyLog/config.json")).contains("vl_token", modPackage.installId());
    }

    @Test
    void unreadableManifestVersionIsNull() throws IOException {
        writeTemplate(Map.of("ValleyLog/manifest.json", "{ // comment\n \"Version\": \"1.2.0\", }"));
        assertThat(service().update().version()).isNull();
    }

    @Test
    void offersTheHighestVersionWhateverTheFileTimes() throws IOException {
        for (String version : new String[] {"1.10.0", "1.9.2", "1.2.0"}) {
            writeTemplate("ValleyLog " + version + ".zip", Map.of("ValleyLog/manifest.json", "{\"Version\":\"" + version + "\"}"));
        }
        Files.setLastModifiedTime(dist.resolve("ValleyLog 1.10.0.zip"), FileTime.fromMillis(0));

        assertThat(service().latestVersion()).isEqualTo("1.10.0");
    }

    @Test
    void unavailableUntilBuilt() {
        assertThatThrownBy(() -> service().latestVersion()).isInstanceOf(ModPackageUnavailableException.class);
    }

    private void writeTemplate(Map<String, String> entries) throws IOException {
        writeTemplate("ValleyLog 1.2.0.zip", entries);
    }

    private void writeTemplate(String name, Map<String, String> entries) throws IOException {
        try (OutputStream file = Files.newOutputStream(dist.resolve(name)); var out = new ZipOutputStream(file)) {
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
