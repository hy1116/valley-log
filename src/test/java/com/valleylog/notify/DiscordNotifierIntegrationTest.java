package com.valleylog.notify;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

import com.sun.net.httpserver.HttpServer;
import com.valleylog.TestcontainersConfiguration;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class DiscordNotifierIntegrationTest {

    private static final BlockingQueue<String> RECEIVED = new LinkedBlockingQueue<>();
    private static final HttpServer DISCORD = discord();

    @TempDir static Path dir;

    @Autowired MockMvcTester mvc;
    @Autowired JsonMapper json;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("valleylog.deploy.dir", () -> dir.toString());
        registry.add("valleylog.admin.host", () -> "admin.test");
    }

    private static HttpServer discord() {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
            server.createContext("/hook", exchange -> {
                RECEIVED.add(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                exchange.sendResponseHeaders(204, -1);
                exchange.close();
            });
            server.start();
            return server;
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @AfterAll
    static void stop() {
        DISCORD.stop(0);
    }

    private JsonNode createFarm() {
        return json.readTree(mvc.post().uri("/api/farms").exchange().getResponse().getContentAsByteArray());
    }

    private void sync(JsonNode farm, String timeOfDay) {
        assertThat(mvc.put().uri("/api/ingest/snapshot").contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + farm.get("ingestToken").asString())
                .content("""
                        {"farmName": "Secret", "timeOfDay": %s, "date": {"year": 1, "season": "spring", "day": 3}, "museumDonations": [],
                         "farmers": [{"uniqueId": 42, "name": "A", "host": true, "money": 1, "totalMoneyEarned": 1,
                          "fishCaught": {}, "friendshipPoints": {}, "recipesCooked": {}, "cookingRecipesKnown": []}]}
                        """.formatted(timeOfDay))).hasStatusOk();
    }

    @Test
    void tellsOnceWhenTheGameFirstSyncs() throws Exception {
        Path webhook = dir.resolve(DiscordNotifier.WEBHOOK_FILE);
        JsonNode quiet = createFarm();
        sync(quiet, "600"); // not set up yet: nothing happens
        Files.writeString(webhook, "not an address\n");
        sync(createFarm(), "600"); // a broken one does not fail the sync

        Files.writeString(webhook, "http://localhost:" + DISCORD.getAddress().getPort() + "/hook\n");
        JsonNode farm = createFarm();
        sync(farm, "null"); // like an uploaded save
        sync(farm, "600");
        sync(farm, "700");
        sync(quiet, "700");

        String id = farm.get("farmId").asString();
        JsonNode message = json.readTree(RECEIVED.poll(10, TimeUnit.SECONDS));
        assertThat(message.get("content").asString()).contains(id.substring(0, 8), "https://admin.test").doesNotContain(id, "Secret");
        assertThat(RECEIVED.poll(1, TimeUnit.SECONDS)).isNull();
    }
}
