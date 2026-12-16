package com.valleylog.admin;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;
import com.valleylog.ApiTraffic;
import com.valleylog.TestcontainersConfiguration;
import com.valleylog.farm.FarmOwners;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(properties = "valleylog.mod-errors.enabled=true")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class AdminIntegrationTest {

    private static final String HOST = "admin.test";
    private static final RSAKey KEY = key();
    private static final HttpServer CLOUDFLARE = cloudflare();
    private static final String ISSUER = "http://localhost:" + CLOUDFLARE.getAddress().getPort();

    @Autowired MockMvcTester mvc;
    @Autowired JdbcClient jdbc;
    @Autowired JsonMapper json;
    @Autowired ApiTraffic traffic;
    @Autowired FarmOwners owners;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("valleylog.admin.host", () -> HOST);
        registry.add("valleylog.admin.issuer", () -> ISSUER);
        registry.add("valleylog.admin.audience", () -> "our-app");
        registry.add("valleylog.admin.emails", () -> "owner@example.com");
    }

    private static RSAKey key() {
        try {
            return new RSAKeyGenerator(2048).keyID("k1").generate();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private static HttpServer cloudflare() {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
            byte[] keys = new JWKSet(KEY.toPublicJWK()).toString().getBytes(StandardCharsets.UTF_8);
            server.createContext("/cdn-cgi/access/certs", exchange -> {
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, keys.length);
                exchange.getResponseBody().write(keys);
                exchange.close();
            });
            server.start();
            return server;
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    @AfterAll
    static void stop() {
        CLOUDFLARE.stop(0);
    }

    private static String login(RSAKey key, String issuer, String audience, String email, long secondsLeft) throws Exception {
        var jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID("k1").build(), new JWTClaimsSet.Builder()
                .issuer(issuer).audience(audience).claim("email", email)
                .issueTime(Date.from(Instant.now().minusSeconds(7200)))
                .expirationTime(Date.from(Instant.now().plusSeconds(secondsLeft))).build());
        jwt.sign(new RSASSASigner(key));
        return jwt.serialize();
    }

    private static String owner() throws Exception {
        return login(KEY, ISSUER, "our-app", "Owner@example.com", 600);
    }

    private MvcTestResult get(String host, String path, String login) {
        var request = mvc.get().uri(path).header("Host", host);
        return (login == null ? request : request.header(AccessLogin.HEADER, login)).exchange();
    }

    @Test
    void refusesEveryoneButTheOperator() throws Exception {
        for (String path : new String[] {"/", "/api/admin/summary", "/assets/x.js", "/api/farms"}) {
            assertThat(get(HOST, path, null)).as(path).hasStatus(HttpStatus.FORBIDDEN);
        }
        String[] refused = {
                "nonsense",
                login(key(), ISSUER, "our-app", "owner@example.com", 600), // 다른 사람이 서명한 것
                login(KEY, "https://other.example", "our-app", "owner@example.com", 600),
                login(KEY, ISSUER, "other-app", "owner@example.com", 600),
                login(KEY, ISSUER, "our-app", "guest@example.com", 600),
                login(KEY, ISSUER, "our-app", null, 600),
                login(KEY, ISSUER, "our-app", "owner@example.com", -600),
        };
        for (String token : refused) {
            assertThat(get(HOST, "/api/admin/summary", token)).hasStatus(HttpStatus.FORBIDDEN);
        }
        assertThat(get(HOST, "/api/admin/summary", owner())).hasStatusOk();
        assertThat(get(HOST + ":443", "/api/admin/summary", owner())).hasStatusOk();
        assertThat(get(HOST, "/", owner())).hasStatusOk().hasForwardedUrl("/admin.html");
        assertThat(get(HOST, "/api/farms/" + UUID.randomUUID(), owner())).hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void doesNotExistOnOtherHosts() throws Exception {
        for (String path : new String[] {"/api/admin/summary", "/api/admin/farms", "/api//admin/summary", "/api/admin;x/summary",
                "/admin.html"}) {
            assertThat(get("valleylog.hypepia.com", path, owner()).getResponse().getStatus()).as(path).isIn(400, 404);
        }
        assertThat(mvc.get().uri("/api/admin/summary").header("Host", "valleylog.hypepia.com")
                .header("X-Forwarded-Host", HOST).header(AccessLogin.HEADER, owner())).hasStatus(HttpStatus.NOT_FOUND);
    }

    private MvcTestResult change(HttpMethod method, String path, String origin, String login) {
        var request = mvc.method(method).uri(path).header("Host", HOST);
        if (origin != null) request = request.header("Origin", origin);
        return (login == null ? request : request.header(AccessLogin.HEADER, login)).exchange();
    }

    private JsonNode post(String path, String body) {
        var result = mvc.post().uri(path).contentType(MediaType.APPLICATION_JSON).content(body)
                .with(r -> { r.setRemoteAddr("10.9.0.1"); return r; }).exchange();
        assertThat(result).hasStatus(HttpStatus.CREATED);
        return json.readTree(result.getResponse().getContentAsByteArray());
    }

    @Test
    void managesFarmsAndPosts() throws Exception {
        String site = "https://" + HOST;
        JsonNode farm = post("/api/farms", "{}");
        String id = farm.get("farmId").asString();
        String path = "/api/admin/farms/" + id;

        assertThat(change(HttpMethod.DELETE, path, site, null)).hasStatus(HttpStatus.FORBIDDEN);
        for (String origin : new String[] {null, "null", "https://evil.example", "https://valleylog.hypepia.com"}) {
            assertThat(change(HttpMethod.DELETE, path, origin, owner())).as("from " + origin).hasStatus(HttpStatus.FORBIDDEN);
            assertThat(change(HttpMethod.POST, path + "/key", origin, owner())).as("from " + origin).hasStatus(HttpStatus.FORBIDDEN);
        }
        assertThat(mvc.delete().uri(path).header("Host", "valleylog.hypepia.com").header("Origin", site)
                .header(AccessLogin.HEADER, owner())).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(mvc.get().uri("/api/farms/" + id)).hasStatusOk();

        var reset = change(HttpMethod.POST, path + "/key", site, owner());
        assertThat(reset).hasStatusOk().headers().hasValue("Cache-Control", "no-store");
        String key = json.readTree(reset.getResponse().getContentAsByteArray()).get("ingestToken").asString();
        assertThat(replaceKey(id, farm.get("ingestToken").asString())).hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(replaceKey(id, key)).hasStatusOk();

        jdbc.sql("INSERT INTO farm_days (farm_id, save_id, day, captured_at, record) VALUES (?, 1, 1, now(), '{}')").param(UUID.fromString(id)).update();
        assertThat(change(HttpMethod.DELETE, path, site, owner())).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(change(HttpMethod.DELETE, path, site, owner())).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(change(HttpMethod.POST, path + "/key", site, owner())).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(mvc.get().uri("/api/farms/" + id)).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(jdbc.sql("SELECT kind FROM access_log WHERE farm_id = ? AND detail = '관리자' ORDER BY id").param(UUID.fromString(id))
                .query(String.class).list()).containsExactly("KEY_REPLACED", "FARM_DELETED");

        UUID writer = UUID.fromString(post("/api/farms", "{\"name\":\"Moon\"}").get("farmId").asString());
        jdbc.sql("UPDATE farms SET snapshot = '{}' WHERE id = ?").param(writer).update();
        String guide = UUID.randomUUID().toString();
        jdbc.sql("""
                INSERT INTO guides (id, category, title, author, body, created_at, updated_at, edit_token_hash)
                VALUES (?, 'general', 't', 'a', 'b', now(), now(), '')""").param(UUID.fromString(guide)).update();
        comment("guides/" + guide, writer);
        String comment = comment("fish/128", writer);
        assertThat(get(HOST, "/api/admin/comments", owner())).bodyJson()
                .hasPathSatisfying("$.items[0].itemName", v -> v.assertThat().isEqualTo("복어"))
                .hasPathSatisfying("$.items[1].itemName", v -> v.assertThat().isEqualTo("t"));
        assertThat(get(HOST, "/api/admin/guides", owner())).bodyJson()
                .hasPathSatisfying("$.items[0].comments", v -> v.assertThat().isEqualTo(1));
        assertThat(change(HttpMethod.DELETE, "/api/admin/comments/" + comment, site, owner())).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(change(HttpMethod.DELETE, "/api/admin/guides/" + guide, site, owner())).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(change(HttpMethod.DELETE, "/api/admin/guides/" + guide, site, owner())).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(jdbc.sql("SELECT count(*) FROM comments").query(Long.class).single()).as("the guide's comment goes too").isZero();

        String visited = post("/api/farms", "{\"name\":\"Mint\"}").get("farmId").asString();
        UUID entry = UUID.randomUUID();
        jdbc.sql("""
                INSERT INTO guestbook_entries (id, farm_id, author, body, game_year, game_season, game_day, created_at, delete_token_hash)
                VALUES (?, ?, 'a', 'hi', 1, 'spring', 1, now(), '')""").params(entry, UUID.fromString(visited)).update();
        assertThat(get(HOST, "/api/admin/guestbook", owner())).bodyJson()
                .hasPathSatisfying("$.items[0].farmName", v -> v.assertThat().isEqualTo("Mint"));
        assertThat(change(HttpMethod.DELETE, "/api/admin/guestbook/" + entry, site, owner())).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(change(HttpMethod.DELETE, "/api/admin/guestbook/" + entry, site, owner())).hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void answersFeedback() throws Exception {
        UUID id = UUID.randomUUID();
        jdbc.sql("INSERT INTO feedback (id, category, body, created_at) VALUES (?, 'idea', 'b', now() + interval '1 hour')").param(id).update();
        String path = "/api/admin/feedback/" + id + "/reply";
        assertThat(reply(path, " ")).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(reply("/api/admin/feedback/" + UUID.randomUUID() + "/reply", "hi")).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(reply(path, "first")).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(reply(path, " second ")).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(get(HOST, "/api/admin/feedback", owner())).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.items[0].reply", v -> v.assertThat().isEqualTo("second"))
                .hasPathSatisfying("$.items[0].repliedAt", v -> v.assertThat().isNotNull())
                .hasPathSatisfying("$.items[0].readable", v -> v.assertThat().isEqualTo(false));
        jdbc.sql("DELETE FROM feedback WHERE id = ?").param(id).update();
    }

    private MvcTestResult reply(String path, String text) throws Exception {
        return mvc.put().uri(path).header("Host", HOST).header("Origin", "https://" + HOST).header(AccessLogin.HEADER, owner())
                .contentType(MediaType.APPLICATION_JSON).content("{\"reply\":\"" + text + "\"}").exchange();
    }

    private String comment(String item, UUID farm) {
        var result = mvc.post().uri("/api/comments/" + item).contentType(MediaType.APPLICATION_JSON)
                .header(FarmOwners.TOKEN_HEADER, owners.add(farm))
                .content("{\"farmId\":\"" + farm + "\",\"body\":\"hi\"}").exchange();
        assertThat(result).hasStatus(HttpStatus.CREATED);
        return json.readTree(result.getResponse().getContentAsByteArray()).get("comment").get("id").asString();
    }

    private MvcTestResult replaceKey(String farm, String key) {
        return mvc.post().uri("/api/ingest/key?farmId=" + farm).header("Authorization", "Bearer " + key).exchange();
    }

    @Test
    void showsFarmsFeedbackAndTheAccessLog() throws Exception {
        jdbc.sql("DELETE FROM farms").update();
        jdbc.sql("DELETE FROM feedback").update();
        UUID linked = UUID.randomUUID();
        UUID save = UUID.randomUUID();
        UUID unlinked = UUID.randomUUID();
        for (UUID id : new UUID[] {linked, save, unlinked}) {
            jdbc.sql("INSERT INTO farms (id, ingest_token_hash, created_at) VALUES (?, ?, now())").params(id, id.toString()).update();
        }
        String mod = "{\"farmName\":\"Moonlight\",\"timeOfDay\":600,\"installId\":\"VL-1\",\"farmers\":[{},{}],\"mods\":[{\"id\":\"a\",\"version\":\"9\"},{\"id\":\"ValleyLog.Sync\",\"version\":\"1.5.0\"}]}";
        jdbc.sql("UPDATE farms SET snapshot = ?::jsonb, snapshot_received_at = now() WHERE id = ?").params(mod, linked).update();
        jdbc.sql("UPDATE farms SET snapshot = ?::jsonb, snapshot_received_at = now() - interval '3 days' WHERE id = ?")
                .params("{\"farmName\":\"Old\",\"timeOfDay\":null,\"mods\":null,\"farmers\":[{}]}", save).update();
        jdbc.sql("INSERT INTO feedback (id, category, body, contact, created_at) VALUES (?, 'bug', 'b', 'a@example.com', now())")
                .param(UUID.randomUUID()).update();
        jdbc.sql("INSERT INTO access_log (at, kind, farm_id, client) VALUES (now(), 'FARM_CREATED', ?, '9.9.9.9')").param(linked).update();

        jdbc.sql("""
                INSERT INTO farm_days (farm_id, save_id, day, captured_at, record)
                SELECT ?, 1, d, now() - interval '5 days', '{}' FROM generate_series(1, 2) d""").param(linked).update();

        assertThat(get(HOST, "/api/admin/summary", owner())).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.totals.farms", v -> v.assertThat().isEqualTo(3))
                .hasPathSatisfying("$.totals.linked", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.totals.syncedToday", v -> v.assertThat().isEqualTo(1))
                .hasPathSatisfying("$.totals.syncedThisWeek", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.days.length()", v -> v.assertThat().isEqualTo(14))
                .hasPathSatisfying("$.days[13].created", v -> v.assertThat().isEqualTo(3))
                .hasPathSatisfying("$.days[13].linked", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.days[13].synced", v -> v.assertThat().isEqualTo(1))
                .hasPathSatisfying("$.days[10].synced", v -> v.assertThat().isEqualTo(1))
                .hasPathSatisfying("$.days[8].synced", v -> v.assertThat().as("two days of one farm").isEqualTo(1))
                .hasPathSatisfying("$.days[12].synced", v -> v.assertThat().isEqualTo(0));
        assertThat(get(HOST, "/api/admin/farms", owner())).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.total", v -> v.assertThat().isEqualTo(3))
                .hasPathSatisfying("$.items[0].name", v -> v.assertThat().isEqualTo("Moonlight"))
                .hasPathSatisfying("$.items[0].viaMod", v -> v.assertThat().isEqualTo(true))
                .hasPathSatisfying("$.items[0].modVersion", v -> v.assertThat().isEqualTo("1.5.0"))
                .hasPathSatisfying("$.items[0].farmers", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.items[1].viaMod", v -> v.assertThat().isEqualTo(false))
                .hasPathSatisfying("$.items[2].viaMod", v -> v.assertThat().isNull());
        assertThat(get(HOST, "/api/admin/farms?linked=false", owner())).bodyJson()
                .hasPathSatisfying("$.items.length()", v -> v.assertThat().isEqualTo(1))
                .hasPathSatisfying("$.items[0].id", v -> v.assertThat().isEqualTo(unlinked.toString()));
        assertThat(get(HOST, "/api/admin/feedback", owner())).bodyJson()
                .hasPathSatisfying("$.items[0].email", v -> v.assertThat().isEqualTo("a@example.com"));
        assertThat(get(HOST, "/api/admin/access-log?farm=" + linked, owner())).bodyJson()
                .hasPathSatisfying("$.total", v -> v.assertThat().isEqualTo(1))
                .hasPathSatisfying("$.items[0].client", v -> v.assertThat().isEqualTo("9.9.9.9"));
        assertThat(get(HOST, "/api/admin/access-log", owner())).hasStatusOk();
    }

    private MvcTestResult sync(String key, String extra) {
        return mvc.put().uri("/api/ingest/snapshot").contentType(MediaType.APPLICATION_JSON).header("Authorization", "Bearer " + key)
                .content("""
                        {"farmName": "Fresh", %s "date": {"year": 1, "season": "spring", "day": 3}, "museumDonations": [],
                         "farmers": [{"uniqueId": 42, "name": "A", "host": true, "money": 1, "totalMoneyEarned": 1,
                          "fishCaught": {}, "friendshipPoints": {}, "recipesCooked": {}, "cookingRecipesKnown": []}]}
                        """.formatted(extra)).exchange();
    }

    @Test
    void tellsAboutNewlyLinkedFarmsOnce() throws Exception {
        JsonNode farm = post("/api/farms", "{}");
        String key = farm.get("ingestToken").asString();
        String start = now();
        assertThat(sync(key, "")).hasStatusOk(); // 업로드한 세이브처럼 시각이 없다
        assertThat(links(start)).doesNotContain(farm.get("farmId").asString());
        assertThat(sync(key, "\"timeOfDay\": 600,")).hasStatusOk();
        assertThat(links(start)).contains(farm.get("farmId").asString(), "Fresh");
        String later = now();
        assertThat(sync(key, "\"timeOfDay\": 700,")).hasStatusOk();
        assertThat(links(later)).doesNotContain(farm.get("farmId").asString());
    }

    private String now() throws Exception {
        var body = json.readTree(get(HOST, "/api/admin/links", owner()).getResponse().getContentAsByteArray());
        assertThat(body.get("farms").size()).isZero();
        return body.get("now").asString();
    }

    private String links(String after) throws Exception {
        var result = get(HOST, "/api/admin/links?after=" + after, owner());
        assertThat(result).hasStatusOk();
        return result.getResponse().getContentAsString(StandardCharsets.UTF_8);
    }

    @Test
    void countsApiTraffic() throws Exception {
        traffic.flush();
        jdbc.sql("DELETE FROM api_traffic").update();
        String key = post("/api/farms", "{}").get("ingestToken").asString();
        mvc.get().uri("/api/farms/" + UUID.randomUUID()).exchange();
        mvc.get().uri("/api/farms/" + UUID.randomUUID()).exchange();
        mvc.get().uri("/api/made-up/" + UUID.randomUUID()).exchange();
        sync(key, "");
        sync("vl_wrong", "");
        traffic.flush();
        mvc.get().uri("/api/farms/" + UUID.randomUUID()).exchange(); // 같은 행에 더해진다
        jdbc.sql("INSERT INTO api_traffic VALUES (now() - interval '3 days', 'GET', '/api/farms/{farmId}', 10, 0, 2, 50000, 9000)").update();

        for (String days : new String[] {"false", "true"}) {
            int old = days.equals("true") ? 10 : 0;
            assertThat(get(HOST, "/api/admin/traffic?days=" + days, owner())).hasStatusOk().bodyJson()
                    .hasPathSatisfying("$.points.length()", v -> v.assertThat().isEqualTo(old > 0 ? 14 : 24))
                    .hasPathSatisfying("$.routes.length()", v -> v.assertThat().isEqualTo(3))
                    .hasPathSatisfying("$.routes[0].route", v -> v.assertThat().isEqualTo("/api/farms/{farmId}"))
                    .hasPathSatisfying("$.routes[0].requests", v -> v.assertThat().isEqualTo(3 + old))
                    .hasPathSatisfying("$.routes[0].clientErrors", v -> v.assertThat().isEqualTo(3))
                    .hasPathSatisfying("$.routes[0].errors", v -> v.assertThat().isEqualTo(old > 0 ? 2 : 0))
                    .hasPathSatisfying("$.routes[*].route", v -> v.assertThat().asArray()
                            .containsExactlyInAnyOrder("/api/farms/{farmId}", "/api/farms", "(unknown)"));
        }
        assertThat(get(HOST, "/api/admin/traffic?sync=true", owner())).bodyJson()
                .hasPathSatisfying("$.routes.length()", v -> v.assertThat().isEqualTo(1))
                .hasPathSatisfying("$.routes[0].requests", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.routes[0].clientErrors", v -> v.assertThat().isEqualTo(1));
    }

    @Test
    void groupsModErrorsOfAllFarms() throws Exception {
        jdbc.sql("DELETE FROM mod_errors").update();
        String[][] reports = {{"old", "1.6.0"}, {"new", "1.6.1"}};
        for (String[] r : reports) {
            assertThat(mvc.post().uri("/api/ingest/errors").contentType(MediaType.APPLICATION_JSON)
                    .header("Authorization", "Bearer " + post("/api/farms", "{}").get("ingestToken").asString())
                    .content("{\"type\":\"System.Exception\",\"message\":\"%s\",\"stack\":\"at X()\",\"modVersion\":\"%s\",\"os\":\"Windows 11\"}".formatted(r[0], r[1])))
                    .hasStatus(HttpStatus.NO_CONTENT);
        }
        var result = get(HOST, "/api/admin/mod-errors", owner());
        assertThat(result).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.total", v -> v.assertThat().isEqualTo(1))
                .hasPathSatisfying("$.items[0].message", v -> v.assertThat().isEqualTo("new"))
                .hasPathSatisfying("$.items[0].reports", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.items[0].farms", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.items[0].modVersions", v -> v.assertThat().isEqualTo("1.6.0, 1.6.1"))
                .hasPathSatisfying("$.items[0].systems", v -> v.assertThat().isEqualTo("Windows 11"));
        String path = "/api/admin/mod-errors/" + json.readTree(result.getResponse().getContentAsByteArray()).at("/items/0/fingerprint").asString();
        assertThat(change(HttpMethod.DELETE, path, "https://evil.example", owner())).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(change(HttpMethod.DELETE, path, "https://" + HOST, owner())).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(change(HttpMethod.DELETE, path, "https://" + HOST, owner())).hasStatus(HttpStatus.NOT_FOUND);
    }
}
