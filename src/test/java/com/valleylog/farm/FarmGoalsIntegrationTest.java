package com.valleylog.farm;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;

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

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class FarmGoalsIntegrationTest {

    /** double로 정확히 나타낼 수 없는, 실제 게임과 비슷한 크기의 id. */
    private static final long HANA = 4503599627370496123L;
    private static final long JOON = -7203599627370496123L;

    @Autowired MockMvcTester mvc;
    @Autowired JsonMapper json;
    @Autowired JdbcClient jdbc;
    @Autowired FarmService farms;
    @Autowired FarmOwners owners;

    private UUID farm;
    private String key;
    private String owner;

    @BeforeEach
    void farm() {
        var created = farms.create("Mint");
        farm = created.farmId();
        key = created.ingestToken();
        owner = owners.add(farm);
        play(1, "", "", false);
    }

    @Test
    void keepsTheDayAGoalWasReachedEvenAfterGoingBack() {
        for (String[] goal : new String[][] {{"fish", "128"}, {"cooking", "194"}, {"museum", "96"}, {"shipping", "24"},
                {"crafting", "Chest"}, {"friends", "Abigail"}, {"bundles", "24"}}) {
            assertThat(add(HANA, goal[0], goal[1], owner)).as(goal[0]).hasStatus(HttpStatus.CREATED);
        }
        assertThat(goals()).allSatisfy(g -> assertThat(g.get("doneAt").isNull()).isTrue());

        play(5, "\"128\": 1", "\"Abigail\": 2000", true);
        assertThat(goals()).hasSize(7).allSatisfy(g -> {
            assertThat(g.get("doneAt").isNull()).as(g.get("section").asString()).isFalse();
            assertThat(g.get("doneDate").get("day").asInt()).isEqualTo(5);
        });

        play(3, "", "", false);
        play(6, "\"128\": 1", "", false);
        assertThat(goals().get(0).get("doneDate").get("day").asInt()).isEqualTo(5);
    }

    @Test
    void goalsBelongToOneFarmer() {
        assertThat(add(JOON, "fish", "128", owner)).hasStatus(HttpStatus.CREATED);
        play(2, "\"128\": 1", "", false);
        assertThat(goals().get(0).get("farmerId").asLong()).isEqualTo(JOON);
        assertThat(goals().get(0).get("doneAt").isNull()).as("only Hana caught it").isTrue();
    }

    @Test
    void refusesWhatCannotBeAGoal() {
        play(2, "\"128\": 1", "", false);
        assertThat(add(HANA, "fish", "128", owner)).as("done already").hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(add(HANA, "fish", "nope", owner)).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(add(HANA, "weapons", "1", owner)).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(add(HANA, "bundles", "188", owner)).as("no bundle asks for it").hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(add(5, "fish", "129", owner)).as("no such farmer").hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(add(HANA, "fish", "129", owner)).hasStatus(HttpStatus.CREATED);
        assertThat(add(HANA, "fish", "129", owner)).as("again").hasStatus(HttpStatus.CREATED);
        assertThat(goals()).hasSize(1);
    }

    @Test
    void onlyTheOwnerChangesGoalsAndTheyGoWithTheFarm() {
        assertThat(add(HANA, "fish", "129", null)).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(add(HANA, "fish", "129", "wrong")).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(add(HANA, "fish", "129", owners.add(farms.create(null).farmId()))).as("another farm's").hasStatus(HttpStatus.FORBIDDEN);
        assertThat(add(HANA, "fish", "129", owner)).hasStatus(HttpStatus.CREATED);
        String id = goals().get(0).get("id").asString();
        assertThat(delete(id, "wrong")).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(delete(id, owner)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(delete(id, owner)).hasStatus(HttpStatus.NOT_FOUND);

        add(HANA, "fish", "129", owner);
        farms.delete(farm);
        assertThat(mvc.get().uri(url())).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(jdbc.sql("SELECT count(*) FROM farm_goals WHERE farm_id = ?").param(farm).query(Long.class).single()).isZero();
    }

    @Test
    void countGoalsAreReachedByNumbersAndOneTargetPerThing() {
        assertThat(addCount(HANA, "fish", 1L)).hasStatus(HttpStatus.CREATED);
        assertThat(addCount(HANA, "money", 5L)).as("has 5g already").hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(addCount(HANA, "money", 100L)).hasStatus(HttpStatus.CREATED);
        assertThat(addCount(HANA, "money", 200L)).as("replaces the target").hasStatus(HttpStatus.CREATED);
        assertThat(goals()).hasSize(2);
        assertThat(goals().get(1).get("target").asLong()).isEqualTo(200);
        assertThat(goals().get(0).get("target").asLong()).isEqualTo(1);

        play(5, "\"128\": 1", "", false);
        assertThat(goals().get(0).get("doneDate").get("day").asInt()).as("caught one fish").isEqualTo(5);
        assertThat(goals().get(1).get("doneAt").isNull()).isTrue();

        // 달성한 목표에 새 숫자를 정하면 다시 진행 중이 된다.
        assertThat(addCount(HANA, "fish", 2L)).hasStatus(HttpStatus.CREATED);
        assertThat(goals().get(0).get("doneAt").isNull()).isTrue();
    }

    @Test
    void refusesCountGoalsThatCannotBeCounted() {
        assertThat(addCount(HANA, "weapons", 3L)).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(addCount(HANA, "fish", null)).as("no target").hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(addCount(HANA, "fish", 0L)).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(addCount(HANA, "fish", 9999L)).as("more fish than the game has").hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(addCount(HANA, "farming", 5L)).as("this mod sent no skills").hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(goals()).isEmpty();
    }

    @Test
    void goalsWrittenByHandAreCheckedByHand() {
        assertThat(addCustom(HANA, "  집 2층으로   늘리기 ", owner)).hasStatus(HttpStatus.CREATED);
        assertThat(addCustom(HANA, "집 2층으로 늘리기", owner)).as("the same words twice").hasStatus(HttpStatus.CREATED);
        JsonNode goal = goals().get(0);
        assertThat(goal.get("section").asString()).isEqualTo("custom");
        assertThat(goal.get("title").asString()).isEqualTo("집 2층으로 늘리기");
        assertThat(goals()).hasSize(2);
        String id = goal.get("id").asString();

        play(4, "\"128\": 1", "\"Abigail\": 2000", true);
        assertThat(goals().get(0).get("doneAt").isNull()).as("the game cannot tell").isTrue();

        assertThat(done(id, true, "wrong")).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(done(id, true, owner)).hasStatusOk();
        assertThat(goals().get(0).get("doneDate").get("day").asInt()).isEqualTo(4);
        play(7, "", "", false);
        assertThat(done(id, true, owner)).as("checked already").hasStatusOk();
        assertThat(goals().get(0).get("doneDate").get("day").asInt()).as("keeps the first day").isEqualTo(4);
        assertThat(done(id, false, owner)).hasStatusOk();
        assertThat(goals().get(0).get("doneAt").isNull()).isTrue();

        assertThat(delete(id, owner)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(done(id, true, owner)).hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void refusesGoalsWrittenByHandThatAreEmptyOrLong() {
        assertThat(addCustom(HANA, "   ", owner)).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(addCustom(HANA, null, owner)).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(addCustom(HANA, "가".repeat(101), owner)).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(addCustom(5, "가", owner)).as("no such farmer").hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(addCustom(HANA, "가", null)).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(goals()).isEmpty();

        assertThat(add(HANA, "fish", "129", owner)).hasStatus(HttpStatus.CREATED);
        assertThat(done(goals().get(0).get("id").asString(), true, owner)).as("the game checks this one").hasStatus(HttpStatus.BAD_REQUEST);
    }

    private MvcTestResult addCustom(long farmer, String title, String token) {
        var body = new java.util.HashMap<String, Object>(Map.of("farmerId", (double) farmer, "section", "custom"));
        body.put("title", title);
        var request = mvc.post().uri(url()).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        return (token == null ? request : request.header(FarmOwners.TOKEN_HEADER, token)).exchange();
    }

    private MvcTestResult done(String id, boolean done, String token) {
        return mvc.put().uri(url() + "/" + id + "/done").contentType(MediaType.APPLICATION_JSON).header(FarmOwners.TOKEN_HEADER, token)
                .content("{\"done\": " + done + "}").exchange();
    }

    private MvcTestResult addCount(long farmer, String metric, Long target) {
        var body = new java.util.HashMap<String, Object>(Map.of("farmerId", (double) farmer, "section", "count", "itemId", metric));
        body.put("target", target);
        return mvc.post().uri(url()).contentType(MediaType.APPLICATION_JSON).header(FarmOwners.TOKEN_HEADER, owner)
                .content(json.writeValueAsString(body)).exchange();
    }

    private String url() {
        return "/api/farms/" + farm + "/goals";
    }

    /** 브라우저처럼 농부 id를 double로 보낸다. */
    private MvcTestResult add(long farmer, String section, String item, String token) {
        var request = mvc.post().uri(url()).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("farmerId", (double) farmer, "section", section, "itemId", item)));
        return (token == null ? request : request.header(FarmOwners.TOKEN_HEADER, token)).exchange();
    }

    private MvcTestResult delete(String id, String token) {
        return mvc.delete().uri(url() + "/" + id).header(FarmOwners.TOKEN_HEADER, token).exchange();
    }

    private java.util.List<JsonNode> goals() {
        MvcTestResult result = mvc.get().uri(url()).exchange();
        assertThat(result).hasStatusOk();
        return json.readTree(result.getResponse().getContentAsByteArray()).valueStream().toList();
    }

    /** @param rest 물고기와 호감도 말고 나머지도 모두 해냈는지 */
    private void play(int day, String fish, String friends, boolean rest) {
        String farmer = """
                {"uniqueId": %d, "name": "a", "host": %s, "money": 5, "totalMoneyEarned": 10, "fishCaught": {%s}, "friendshipPoints": {%s},
                 "cookingRecipesKnown": [], "recipesCooked": {%s}, "itemsShipped": {%s}, "craftingRecipes": {%s}}""";
        assertThat(mvc.put().uri("/api/ingest/snapshot").header("Authorization", "Bearer " + key)
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"date": {"year": 1, "season": "summer", "day": %d}, "museumDonations": [%s], "farmers": [%s, %s],
                         "communityCenter": {"joja": false, "bundleData": {"Pantry/0": "Spring Crops/O 465 20/24 1 0 190 1 0/0/2//Spring Crops"},
                                             "bundleProgress": {"0": [%s, false]}}}""".formatted(day, rest ? "\"96\"" : "",
                        farmer.formatted(HANA, true, fish, friends, rest ? "\"194\": 1" : "", rest ? "\"24\": 1" : "", rest ? "\"Chest\": 1" : ""),
                        farmer.formatted(JOON, false, "", "", "", "", ""), rest))).hasStatusOk();
    }
}
