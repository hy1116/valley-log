package com.valleylog.live;

import static org.assertj.core.api.Assertions.assertThat;

import java.lang.reflect.Type;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.web.client.RestClient;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;

import com.valleylog.TestcontainersConfiguration;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class LiveUpdatesIntegrationTest {

    @LocalServerPort int port;
    @Autowired JsonMapper json;
    @Autowired FarmWatchers watchers;

    private RestClient http;
    private WebSocketStompClient stompClient;
    private UUID farmId;
    private String token;

    @BeforeEach
    void setUp() {
        http = RestClient.create("http://localhost:" + port);
        stompClient = new WebSocketStompClient(new StandardWebSocketClient());
        JsonNode created = json.readTree(http.post().uri("/api/farms").contentType(MediaType.APPLICATION_JSON)
                .body("{}").retrieve().body(String.class));
        farmId = UUID.fromString(created.get("farmId").asString());
        token = created.get("ingestToken").asString();
    }

    @AfterEach
    void tearDown() {
        stompClient.stop();
    }

    @Test
    void subscriberReceivesProgressWhenSnapshotArrives() throws Exception {
        BlockingQueue<byte[]> received = subscribe(connect(), "/topic/farms/" + farmId);

        JsonNode update = sendSnapshotsUntilReceived(received);

        assertThat(update.get("id").asString()).isEqualTo(farmId.toString());
        assertThat(update.at("/progress/farmName").asString()).isEqualTo("Live Farm");
        assertThat(update.at("/progress/farmers/0/fish/completed").asInt()).isEqualTo(1);
    }

    @Test
    void knowsWhetherAnyoneIsWatchingAFarm() throws Exception {
        assertThat(watchers.isWatched(farmId)).isFalse();

        StompSession first = connect();
        subscribe(first, "/topic/farms/" + farmId);
        StompSession.Subscription second = connect().subscribe("/topic/farms/" + farmId,
                new QueueingHandler(new LinkedBlockingQueue<>()));
        awaitWatched(true);

        first.disconnect();
        Thread.sleep(300);
        assertThat(watchers.isWatched(farmId)).as("the other one still watches").isTrue();

        second.unsubscribe();
        awaitWatched(false);
    }

    private void awaitWatched(boolean expected) throws InterruptedException {
        for (int i = 0; i < 40 && watchers.isWatched(farmId) != expected; i++) {
            Thread.sleep(50);
        }
        assertThat(watchers.isWatched(farmId)).isEqualTo(expected);
    }

    @Test
    void clientsCannotPublishToFarmTopics() throws Exception {
        BlockingQueue<byte[]> watcher = subscribe(connect(), "/topic/farms/" + farmId);
        sendSnapshotsUntilReceived(watcher); // 구독이 시작됐다

        StompSession attacker = connect();
        attacker.send("/topic/farms/" + farmId, "{\"progress\":\"fake\"}".getBytes());

        assertThat(watcher.poll(1, TimeUnit.SECONDS)).isNull();
    }

    @Test
    void cannotSubscribeToArbitraryDestinations() throws Exception {
        StompSession session = connect();
        session.subscribe("/topic/anything", new QueueingHandler(new LinkedBlockingQueue<>()));

        // 서버는 잘못된 SUBSCRIBE에 ERROR 프레임으로 답하고 연결을 닫는다.
        for (int i = 0; i < 20 && session.isConnected(); i++) {
            Thread.sleep(100);
        }
        assertThat(session.isConnected()).isFalse();
    }

    private JsonNode sendSnapshotsUntilReceived(BlockingQueue<byte[]> received) throws InterruptedException {
        // SUBSCRIBE는 비동기다. 구독이 자리 잡을 때까지 더 새로운 스냅샷을 다시 보낸다.
        Instant capturedAt = Instant.parse("2026-12-14T10:00:00Z");
        for (int attempt = 0; attempt < 20; attempt++) {
            putSnapshot(capturedAt.plusSeconds(attempt));
            byte[] payload = received.poll(250, TimeUnit.MILLISECONDS);
            if (payload != null) {
                return json.readTree(payload);
            }
        }
        throw new AssertionError("No live update received");
    }

    private void putSnapshot(Instant capturedAt) {
        http.put().uri("/api/ingest/snapshot")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .body("""
                        {"capturedAt":"%s","gameVersion":"1.6.15","farmName":"Live Farm",
                         "date":{"year":1,"season":"spring","day":5},"museumDonations":[],
                         "farmers":[{"uniqueId":1,"name":"Hana","host":true,"money":0,"totalMoneyEarned":0,
                                     "fishCaught":{"128":1},"friendshipPoints":{}}]}
                        """.formatted(capturedAt))
                .retrieve()
                .toBodilessEntity();
    }

    private StompSession connect() throws Exception {
        var headers = new WebSocketHttpHeaders();
        headers.setOrigin("http://localhost:" + port);
        return stompClient.connectAsync("ws://localhost:" + port + "/ws", headers, new StompSessionHandlerAdapter() {})
                .get(5, TimeUnit.SECONDS);
    }

    private static BlockingQueue<byte[]> subscribe(StompSession session, String destination) {
        BlockingQueue<byte[]> queue = new LinkedBlockingQueue<>();
        session.subscribe(destination, new QueueingHandler(queue));
        return queue;
    }

    private record QueueingHandler(BlockingQueue<byte[]> queue) implements StompFrameHandler {

        @Override
        public Type getPayloadType(StompHeaders headers) {
            return byte[].class;
        }

        @Override
        public void handleFrame(StompHeaders headers, Object payload) {
            queue.add((byte[]) payload);
        }
    }
}
