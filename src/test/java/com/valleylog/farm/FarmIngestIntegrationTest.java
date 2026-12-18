package com.valleylog.farm;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.context.event.EventListener;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

import com.valleylog.TestcontainersConfiguration;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, FarmIngestIntegrationTest.EventRecorder.class})
class FarmIngestIntegrationTest {

    @Autowired MockMvcTester mvc;
    @Autowired JsonMapper json;
    @Autowired EventRecorder recorder;
    @Autowired JdbcClient jdbc;

    private UUID farmId;
    private String token;

    @BeforeEach
    void createFarm() {
        var result = mvc.post().uri("/api/farms").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Test Farm\"}").exchange();
        assertThat(result).hasStatus(HttpStatus.CREATED);
        JsonNode body = json.readTree(result.getResponse().getContentAsByteArray());
        farmId = UUID.fromString(body.get("farmId").asString());
        token = body.get("ingestToken").asString();
        assertThat(token).startsWith("vl_");
        recorder.events.clear();
    }

    @Test
    void farmCreatedWithoutNameGoesByItsNameInTheGame() {
        var created = mvc.post().uri("/api/farms").exchange();
        assertThat(created).hasStatus(HttpStatus.CREATED);
        JsonNode body = json.readTree(created.getResponse().getContentAsByteArray());
        String url = "/api/farms/" + body.get("farmId").asString();
        assertThat(mvc.get().uri(url)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.name", v -> v.assertThat().isNull());

        assertThat(mvc.put().uri("/api/ingest/snapshot").contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + body.get("ingestToken").asString())
                .content(snapshot("2026-07-14T10:00:00Z", ""))).hasStatusOk();
        assertThat(mvc.get().uri(url)).bodyJson()
                .hasPathSatisfying("$.name", v -> v.assertThat().isEqualTo("Moonlight"));
    }

    @Test
    void farmHasNoProgressUntilFirstSnapshot() {
        assertThat(mvc.get().uri("/api/farms/{id}", farmId))
                .hasStatusOk()
                .bodyJson()
                .hasPathSatisfying("$.name", v -> v.assertThat().isEqualTo("Test Farm"))
                .hasPathSatisfying("$.progress", v -> v.assertThat().isNull());
    }

    @Test
    void storesSnapshotAndComputesProgress() {
        assertThat(putSnapshot(token, snapshot("2026-12-14T10:00:00Z", "128", "129")))
                .hasStatusOk()
                .bodyJson().hasPathSatisfying("$.applied", v -> v.assertThat().isEqualTo(true));

        assertThat(mvc.get().uri("/api/farms/{id}", farmId))
                .hasStatusOk()
                .bodyJson()
                .hasPathSatisfying("$.lastCapturedAt", v -> v.assertThat().isEqualTo("2026-12-14T10:00:00Z"))
                .hasPathSatisfying("$.progress.museum.completed", v -> v.assertThat().isEqualTo(1))
                .hasPathSatisfying("$.progress.farmers[0].fish.completed", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.progress.farmers[0].friendships[0].hearts", v -> v.assertThat().isEqualTo(4))
                .hasPathSatisfying("$.smapiVersion", v -> v.assertThat().isEqualTo("4.3.2"))
                .hasPathSatisfying("$.mods[0].id", v -> v.assertThat().isEqualTo("Pathoschild.LookupAnything"))
                .hasPathSatisfying("$.mods[0].version", v -> v.assertThat().isEqualTo("1.49.0"))
                // 차례로 catalog/nexus-mods.json에 있는 것, 모드가 보낸 것, 둘 다 아닌 것.
                .hasPathSatisfying("$.mods[0].nexusId", v -> v.assertThat().isEqualTo(541))
                .hasPathSatisfying("$.mods[1].nexusId", v -> v.assertThat().isEqualTo(12345))
                .hasPathSatisfying("$.mods[2].nexusId", v -> v.assertThat().isNull())
                .hasPathSatisfying("$.installId", v -> v.assertThat().isEqualTo("VL-ABCD-2345"))
                .hasPathSatisfying("$.progress.farmers[0].cooking.cooked.completed", v -> v.assertThat().isEqualTo(1))
                .hasPathSatisfying("$.progress.farmers[0].cooking.knownIds.length()", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.progress.farmers[0].skills.farming.level", v -> v.assertThat().isEqualTo(6))
                .hasPathSatisfying("$.progress.farmers[0].shipping.completed", v -> v.assertThat().isEqualTo(1))
                .hasPathSatisfying("$.progress.farmers[0].crafting.crafted.completed", v -> v.assertThat().isEqualTo(1))
                .hasPathSatisfying("$.progress.weather", v -> v.assertThat().isEqualTo("rainy"))
                .hasPathSatisfying("$.progress.itemsOwned.24[2]", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.progress.itemNames['FlashShifter.SVE_Fir_Wax']", v -> v.assertThat().isEqualTo("전나무 왁스"))
                .hasPathSatisfying("$.progress.storages[1].color", v -> v.assertThat().isEqualTo("#ff0000"))
                .hasPathSatisfying("$.progress.storages[1].items.24", v -> v.assertThat().isEqualTo(4))
                .hasPathSatisfying("$.progress.goldenWalnuts.found", v -> v.assertThat().isEqualTo(42))
                .hasPathSatisfying("$.progress.goldenWalnuts.limitedDrops.IslandFishing", v -> v.assertThat().isEqualTo(3))
                .hasPathSatisfying("$.progress.goldenWalnuts.collected[0]", v -> v.assertThat().isEqualTo("Mermaid"))
                .hasPathSatisfying("$.progress.unlockedAreas.island", v -> v.assertThat().isEqualTo(true))
                .hasPathSatisfying("$.progress.crops[0].tiles", v -> v.assertThat().isEqualTo(12))
                .hasPathSatisfying("$.progress.buildings.farm[0].type", v -> v.assertThat().isEqualTo("Coop"))
                .hasPathSatisfying("$.progress.farmers[0].professions[0]", v -> v.assertThat().isEqualTo(1))
                .hasPathSatisfying("$.progress.farmers[0].achievements[?(@.id=='6')].achieved", v -> v.assertThat().asArray().containsExactly(true))
                .hasPathSatisfying("$.progress.farmers[0].achievements[?(@.id=='0')].current", v -> v.assertThat().asArray().containsExactly(1000))
                .hasPathSatisfying("$.progress.farmers[0].achievements[?(@.id=='30')].current", v -> v.assertThat().asArray().containsExactly(12))
                .hasPathSatisfying("$.progress.farmers[0].quests[0].title", v -> v.assertThat().isEqualTo("로빈의 특별 주문"))
                .hasPathSatisfying("$.progress.farmers[0].quests[0].objectives[0].count", v -> v.assertThat().isEqualTo(30))
                .hasPathSatisfying("$.progress.farmers[0].quests[0].daysLeft", v -> v.assertThat().isEqualTo(5))
                .hasPathSatisfying("$.progress.farmers[0].secretNotes[1]", v -> v.assertThat().isEqualTo(1001))
                .hasPathSatisfying("$.progress.farmers[0].powers.completed", v -> v.assertThat().isEqualTo(2));
        assertThat(recorder.events).extracting(FarmUpdatedEvent::farmId).containsExactly(farmId);
    }

    @Test
    void recordsTheFarmsGrowthByDay() {
        String url = "/api/farms/" + farmId + "/history";
        assertThat(mvc.get().uri(url)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.days.length()", v -> v.assertThat().isEqualTo(0));

        putSnapshot(token, onDay(3, 600, 1000, snapshot("2026-12-14T10:00:00Z", "128")));
        putSnapshot(token, onDay(3, 1400, 1200, snapshot("2026-12-14T10:10:00Z", "128")));
        putSnapshot(token, onDay(4, 600, 5000, snapshot("2026-12-14T10:20:00Z", "128", "129")));
        assertThat(mvc.get().uri(url)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.days.length()", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.days[0].day", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.days[0].income", v -> v.assertThat().isEqualTo(4000))
                .hasPathSatisfying("$.days[1].farmers[0].newFish[0]", v -> v.assertThat().isEqualTo("129"))
                .hasPathSatisfying("$.days[1].farmers[0].hearts", v -> v.assertThat().isEqualTo(4));

        // 이전 날로 돌아갔다. 농장이 다시 그날에 이를 때까지 나중 날은 보이지 않는다.
        putSnapshot(token, onDay(3, 600, 1000, snapshot("2026-12-14T10:30:00Z", "128")));
        assertThat(mvc.get().uri(url)).bodyJson()
                .hasPathSatisfying("$.days.length()", v -> v.assertThat().isEqualTo(1));

        // 다른 세이브에는 자체 기록이 있다.
        putSnapshot(token, onDay(9, 600, 10, snapshot("2026-12-14T10:40:00Z")).replace("\"uniqueId\": 42", "\"uniqueId\": 77"));
        assertThat(mvc.get().uri(url)).bodyJson()
                .hasPathSatisfying("$.days.length()", v -> v.assertThat().isEqualTo(1))
                .hasPathSatisfying("$.days[0].day", v -> v.assertThat().isEqualTo(8));
        assertThat(mvc.get().uri("/api/farms/{id}/history", UUID.randomUUID())).hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void doesNotRewriteTheDayWhileItGoesOnButShowsItUpToNow() {
        putSnapshot(token, onDay(3, 600, 1000, snapshot("2026-12-14T10:00:00Z", "128")));
        putSnapshot(token, onDay(3, 1400, 1200, snapshot("2026-12-14T10:10:00Z", "128", "129")));
        assertThat(storedTime(3)).as("only the morning is stored").isEqualTo(600);
        String url = "/api/farms/" + farmId + "/history";
        assertThat(mvc.get().uri(url)).bodyJson()
                .hasPathSatisfying("$.days[0].earned", v -> v.assertThat().isEqualTo(1200))
                .hasPathSatisfying("$.days[0].income", v -> v.assertThat().isEqualTo(200));

        // 날이 바뀌면 끝난 날의 마지막 상태가 남는다.
        putSnapshot(token, onDay(3, 2200, 1500, snapshot("2026-12-14T10:20:00Z", "128", "129")));
        putSnapshot(token, onDay(4, 600, 5000, snapshot("2026-12-14T10:30:00Z", "128", "129")));
        assertThat(storedTime(3)).isEqualTo(2200);
        assertThat(storedTime(4)).isEqualTo(600);

        // 저장하지 않고 같은 날을 다시 시작하면 바로 쓴다.
        putSnapshot(token, onDay(4, 1300, 5200, snapshot("2026-12-14T10:40:00Z", "128", "129")));
        putSnapshot(token, onDay(4, 900, 5100, snapshot("2026-12-14T10:50:00Z", "128", "129")));
        assertThat(storedTime(4)).isEqualTo(900);
    }

    private int storedTime(int day) {
        return jdbc.sql("SELECT (record->>'time')::int FROM farm_days WHERE farm_id = ? AND day = ?")
                .params(farmId, day - 1).query(Integer.class).single();
    }

    @Test
    void farmsFromBeforeDaysWereRecordedStartWithWhatTheyHad() {
        putSnapshot(token, onDay(3, 600, 1000, snapshot("2026-12-14T10:00:00Z", "128")));
        jdbc.sql("DELETE FROM farm_days WHERE farm_id = ?").param(farmId).update();
        String url = "/api/farms/" + farmId + "/history";
        assertThat(mvc.get().uri(url)).bodyJson()
                .hasPathSatisfying("$.days.length()", v -> v.assertThat().isEqualTo(1));

        putSnapshot(token, onDay(5, 600, 3000, snapshot("2026-12-14T11:00:00Z", "128", "129")));
        assertThat(mvc.get().uri(url)).bodyJson()
                .hasPathSatisfying("$.days.length()", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.days[0].incomeDays", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.days[0].income", v -> v.assertThat().isEqualTo(2000));
    }

    @Test
    void ignoresSnapshotsOlderThanTheStoredOne() {
        putSnapshot(token, snapshot("2026-12-14T10:00:05Z", "128", "129", "130"));
        assertThat(putSnapshot(token, snapshot("2026-12-14T10:00:00Z", "128")))
                .hasStatusOk()
                .bodyJson().hasPathSatisfying("$.applied", v -> v.assertThat().isEqualTo(false));

        assertThat(mvc.get().uri("/api/farms/{id}", farmId)).bodyJson()
                .hasPathSatisfying("$.progress.farmers[0].fish.completed", v -> v.assertThat().isEqualTo(3));
        assertThat(recorder.events).hasSize(1);
    }

    @Test
    void aSnapshotFromTheFutureDoesNotKeepOutLaterOnes() {
        assertThat(putSnapshot(token, snapshot("2099-01-01T00:00:00Z", "128"))).hasStatusOk();
        assertThat(mvc.get().uri("/api/farms/{id}", farmId)).bodyJson()
                .hasPathSatisfying("$.lastCapturedAt", v -> v.assertThat().asString().doesNotStartWith("2099"));
        assertThat(putSnapshot(token, snapshot(java.time.Instant.now().toString(), "128", "129"))).bodyJson()
                .hasPathSatisfying("$.applied", v -> v.assertThat().isEqualTo(true));

        // 그런 시각을 바로잡기 전에 저장된 것.
        jdbc.sql("UPDATE farms SET snapshot_captured_at = '2099-01-01T00:00:00Z' WHERE id = ?").param(farmId).update();
        assertThat(putSnapshot(token, snapshot(java.time.Instant.now().toString(), "128"))).bodyJson()
                .hasPathSatisfying("$.applied", v -> v.assertThat().isEqualTo(true));
    }

    @Test
    void replacesTheKey() {
        putSnapshot(token, snapshot("2026-12-14T10:00:00Z", "128"));
        assertThat(replaceKey(token, UUID.randomUUID())).as("another farm's key").hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(replaceKey("vl_wrong", farmId)).hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(putSnapshot(token, snapshot("2026-12-14T10:01:00Z"))).as("nothing replaced yet").hasStatusOk();

        var replaced = replaceKey(token, farmId);
        assertThat(replaced).hasStatusOk().headers().hasValue(HttpHeaders.CACHE_CONTROL, "no-store");
        String newToken = json.readTree(replaced.getResponse().getContentAsByteArray()).get("ingestToken").asString();
        assertThat(newToken).startsWith("vl_").isNotEqualTo(token);
        assertThat(putSnapshot(token, snapshot("2026-12-14T10:02:00Z"))).hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(replaceKey(token, farmId)).hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(putSnapshot(newToken, snapshot("2026-12-14T10:02:00Z", "128", "129"))).hasStatusOk();
        assertThat(mvc.get().uri("/api/farms/{id}", farmId)).bodyJson()
                .hasPathSatisfying("$.progress.farmers[0].fish.completed", v -> v.assertThat().isEqualTo(2));
    }

    private org.springframework.test.web.servlet.assertj.MvcTestResult replaceKey(String bearer, UUID farm) {
        return mvc.post().uri("/api/ingest/key?farmId={id}", farm).header(HttpHeaders.AUTHORIZATION, "Bearer " + bearer).exchange();
    }

    @Test
    void rejectsMissingOrWrongToken() {
        assertThat(putSnapshot(null, snapshot("2026-12-14T10:00:00Z"))).hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(putSnapshot("vl_wrong", snapshot("2026-12-14T10:00:00Z"))).hasStatus(HttpStatus.UNAUTHORIZED);
        // 본문을 검증하기 전에 인증한다.
        assertThat(putSnapshot(null, "{}")).hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void rejectsInvalidSnapshot() {
        assertThat(putSnapshot(token, "{\"farmers\":[],\"museumDonations\":[]}")).hasStatus(HttpStatus.BAD_REQUEST);
    }

    @Test
    void importsSaveFile() throws Exception {
        byte[] save = new ClassPathResource("saves/v16_coop.xml").getContentAsByteArray();
        assertThat(mvc.post().uri("/api/ingest/save").header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .multipart().file(new MockMultipartFile("file", "save", "application/xml", save)))
                .hasStatusOk();

        assertThat(mvc.get().uri("/api/farms/{id}", farmId)).bodyJson()
                .hasPathSatisfying("$.progress.farmName", v -> v.assertThat().isEqualTo("Moonlight"))
                .hasPathSatisfying("$.progress.farmers.length()", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.mods", v -> v.assertThat().isNull());
    }

    @Test
    void unknownFarmIs404() {
        assertThat(mvc.get().uri("/api/farms/{id}", UUID.randomUUID())).hasStatus(HttpStatus.NOT_FOUND);
    }

    private MockMvcTester.MockMvcRequestBuilder putSnapshotRequest(String bearer, String body) {
        var request = mvc.put().uri("/api/ingest/snapshot").contentType(MediaType.APPLICATION_JSON).content(body);
        return bearer == null ? request : request.header(HttpHeaders.AUTHORIZATION, "Bearer " + bearer);
    }

    private org.springframework.test.web.servlet.assertj.MvcTestResult putSnapshot(String bearer, String body) {
        return putSnapshotRequest(bearer, body).exchange();
    }

    private static String onDay(int day, int time, long earned, String snapshot) {
        return snapshot.replace("\"day\": 3", "\"day\": " + day).replace("\"timeOfDay\": 1400", "\"timeOfDay\": " + time)
                .replace("\"totalMoneyEarned\": 1000", "\"totalMoneyEarned\": " + earned);
    }

    private static String snapshot(String capturedAt, String... fishIds) {
        StringBuilder fish = new StringBuilder();
        for (String id : fishIds) {
            fish.append(fish.isEmpty() ? "" : ",").append("\"").append(id).append("\":1");
        }
        return """
                {
                  "capturedAt": "%s",
                  "gameVersion": "1.6.15",
                  "farmName": "Moonlight",
                  "date": {"year": 1, "season": "spring", "day": 3},
                  "museumDonations": ["96"],
                  "smapiVersion": "4.3.2",
                  "installId": "VL-ABCD-2345",
                  "weather": "rainy",
                  "timeOfDay": 1400,
                  "itemsOwned": {"24": [3, 0, 2, 0]},
                  "itemNames": {"FlashShifter.SVE_Fir_Wax": "전나무 왁스"},
                  "storages": [{"kind": "inventory", "name": "Hana", "items": {"24": 1}},
                               {"kind": "chest", "place": "농장", "x": 12, "y": 5, "color": "#ff0000", "name": "상자", "items": {"24": 4}}],
                  "goldenWalnuts": {"found": 42, "held": 7, "limitedDrops": {"IslandFishing": 3}, "collected": ["Mermaid"]},
                  "crops": [{"location": "Farm", "seedId": "472", "harvestId": "24", "name": "파스닙", "price": 35, "tiles": 12,
                             "daysToHarvest": 2, "regrowDays": 0, "fertilizer": "368", "watered": true, "dead": false}],
                  "buildings": {"houseUpgradeLevel": 1, "farm": [{"type": "Coop"}], "pamHouse": false, "shortcuts": false},
                  "mods": [{"id": "Pathoschild.LookupAnything", "name": "Lookup Anything", "version": "1.49.0", "author": "Pathoschild"},
                           {"id": "Some.ContentPack", "name": "Some Pack", "version": "1.0.0", "nexusId": 12345},
                           {"id": "Some.UnknownMod", "name": "Unknown", "version": "1.0.0"}],
                  "farmers": [{
                    "uniqueId": 42, "name": "Hana", "host": true, "money": 100, "totalMoneyEarned": 1000,
                    "fishCaught": {%s},
                    "friendshipPoints": {"Abigail": 1000},
                    "cookingRecipesKnown": ["Fried Egg", "Omelet"],
                    "recipesCooked": {"194": 2},
                    "skills": {"farming": {"level": 6, "experience": 4500}, "fishing": {"level": 3, "experience": 900}, "foraging": {"level": 0, "experience": 0}, "mining": {"level": 4, "experience": 1500}, "combat": {"level": 0, "experience": 0}, "luck": {"level": 0, "experience": 0}},
                    "itemsShipped": {"24": 15},
                    "craftingRecipes": {"Chest": 1},
                    "monstersKilled": {"Green Slime": 65},
                    "professions": [1, 5],
                    "achievements": [6],
                    "powers": ["RustyKey", "Book_Void", "SomeMod.Power"],
                    "questsCompleted": 12,
                    "secretNotes": [10, 1001],
                    "quests": [{"kind": "special", "title": "로빈의 특별 주문", "objectives": [{"text": "나무 모으기", "count": 30, "total": 100}],
                                "daysLeft": 5, "moneyReward": 2000, "complete": false}]
                  }]
                }
                """.formatted(capturedAt, fish);
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class EventRecorder {
        final List<FarmUpdatedEvent> events = new ArrayList<>();

        @EventListener
        void on(FarmUpdatedEvent event) {
            events.add(event);
        }
    }
}
