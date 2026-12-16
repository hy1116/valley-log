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
 * 새로 연동된 농장을 Discord로 운영자에게 알린다. 배포 폴더에 웹훅 주소가 없으면 꺼져 있다
 * (scripts/setup-discord.sh). 주소는 비밀이라 로그에 남기지 않는다. 개인정보 처리방침에서 농장 데이터를 넘기지 않는다고
 * 약속했으므로, Discord에는 플레이어에 관한 것을 보내지 않고 농장 이름과 전체 id도 밖으로 내보내지 않는다.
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

    /** 백그라운드에서 보낸다. 게임의 동기화는 Discord를 기다리지도, Discord 때문에 실패하지도 않는다. */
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
            // 오류 종류만 남긴다. 메시지에는 주소가 들어 있을 수 있다.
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
