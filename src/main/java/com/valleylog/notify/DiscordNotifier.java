package com.valleylog.notify;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

import com.valleylog.farm.FarmLinkedEvent;

import tools.jackson.databind.json.JsonMapper;

/**
 * Tells the operator on Discord about newly linked farms. Off unless the deploy directory holds a webhook address
 * (scripts/setup-discord.sh). The address is a secret, so it is never logged. Discord gets nothing about the player:
 * the privacy page promises that farm data is not passed on, so the farm's name and full id stay here.
 */
@Component
class DiscordNotifier {

    static final String WEBHOOK_FILE = "discord-webhook";
    private static final int ATTEMPTS = 3;

    private static final Logger log = LoggerFactory.getLogger(DiscordNotifier.class);

    private final String dir;
    private final String adminHost;
    private final JsonMapper json;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    DiscordNotifier(@Value("${valleylog.deploy.dir:}") String dir, @Value("${valleylog.admin.host:}") String adminHost, JsonMapper json) {
        this.dir = dir;
        this.adminHost = adminHost;
        this.json = json;
    }

    /** Sends in the background: the game's sync neither waits for Discord nor fails with it. */
    @TransactionalEventListener
    void onFarmLinked(FarmLinkedEvent event) {
        try {
            String webhook = webhook();
            if (webhook == null) {
                return;
            }
            String text = "🌱 새 농장이 연동됐어요 (`" + event.farmId().toString().substring(0, 8) + "`)\n<https://" + adminHost + ">";
            send(HttpRequest.newBuilder(URI.create(webhook))
                    .timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "application/json")
                    .header("User-Agent", "DiscordBot (webhook, 1.0)")
                    .POST(BodyPublishers.ofString(json.writeValueAsString(
                            Map.of("content", text, "allowed_mentions", Map.of("parse", List.of())))))
                    .build(), 1);
        } catch (IOException | RuntimeException e) {
            // Only the kind of error: its message could hold the address.
            log.warn("Could not notify Discord: {}", e.getClass().getSimpleName());
        }
    }

    private String webhook() throws IOException {
        if (dir.isBlank() || !Files.isRegularFile(Path.of(dir, WEBHOOK_FILE))) {
            return null;
        }
        String address = Files.readString(Path.of(dir, WEBHOOK_FILE)).strip();
        return address.isEmpty() ? null : address;
    }

    private void send(HttpRequest request, int attempt) {
        http.sendAsync(request, BodyHandlers.discarding()).whenComplete((response, error) -> {
            if (error == null && response.statusCode() < 300) {
                return;
            }
            String problem = error != null ? error.getClass().getSimpleName() : "status " + response.statusCode();
            boolean mayPass = error != null || response.statusCode() == 429 || response.statusCode() >= 500;
            if (mayPass && attempt < ATTEMPTS) {
                CompletableFuture.delayedExecutor(20L * attempt, TimeUnit.SECONDS).execute(() -> send(request, attempt + 1));
            } else {
                log.warn("Could not notify Discord: {}", problem);
            }
        });
    }
}
