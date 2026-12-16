package com.valleylog.guestbook;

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
import com.valleylog.farm.FarmOwners;
import com.valleylog.farm.FarmService;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class GuestbookIntegrationTest {

    private static int visitors;

    @Autowired MockMvcTester mvc;
    @Autowired JsonMapper json;
    @Autowired JdbcClient jdbc;
    @Autowired FarmService farms;
    @Autowired FarmOwners owners;

    private UUID farm;
    private String key;
    /** 농장을 구경하고 글을 쓰는 사람의 농장. */
    private UUID visitor;

    @BeforeEach
    void farmInSummer() {
        visitor = farms.create("Joon").farmId();
        jdbc.sql("UPDATE farms SET snapshot = '{}' WHERE id = ?").param(visitor).update();
        var created = farms.create("Mint");
        farm = created.farmId();
        key = created.ingestToken();
        assertThat(mvc.put().uri("/api/ingest/snapshot").header("Authorization", "Bearer " + key)
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"date": {"year": 2, "season": "summer", "day": 14}, "museumDonations": [],
                         "farmers": [{"uniqueId": 1, "name": "Hana", "host": true, "money": 5, "totalMoneyEarned": 10,
                                      "fishCaught": {}, "friendshipPoints": {}}]}""")).hasStatusOk();
    }

    @Test
    void keepsTheFarmsDateAndLetsTheWriterDelete() {
        JsonNode created = written("  잘 보고 가요  ");
        String id = created.get("entry").get("id").asString();
        assertThat(mvc.get().uri(url(""))).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.closed", v -> v.assertThat().isEqualTo(false))
                .hasPathSatisfying("$.entries[0].author", v -> v.assertThat().isEqualTo("Joon"))
                .hasPathSatisfying("$.entries[0].body", v -> v.assertThat().isEqualTo("잘 보고 가요"))
                .hasPathSatisfying("$.entries[0].date.year", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.entries[0].date.season", v -> v.assertThat().isEqualTo("summer"))
                .hasPathSatisfying("$.entries[0].date.day", v -> v.assertThat().isEqualTo(14))
                .doesNotHavePath("$.entries[0].deleteTokenHash");

        assertThat(delete(id, "wrong", null)).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(delete(id, created.get("deleteToken").asString(), null)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(count()).isZero();
    }

    @Test
    void ownerDeletesAnyEntryAndClosesTheGuestbook() {
        String id = written("hi").get("entry").get("id").asString();
        String owner = owner();
        assertThat(delete(id, null, owner)).hasStatus(HttpStatus.NO_CONTENT);

        written("stays");
        assertThat(close(true, null)).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(close(true, owner)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(write("too late", "10.9.0.1")).hasStatus(HttpStatus.CONFLICT);
        assertThat(mvc.get().uri(url(""))).bodyJson()
                .hasPathSatisfying("$.closed", v -> v.assertThat().isEqualTo(true))
                .hasPathSatisfying("$.entries.length()", v -> v.assertThat().isEqualTo(1));
        assertThat(close(false, owner)).hasStatus(HttpStatus.NO_CONTENT);
        written("open again");
    }

    @Test
    void anotherFarmsOwnerCanChangeNothing() {
        String id = written("hi").get("entry").get("id").asString();
        UUID here = farm;
        farmInSummer();
        String stranger = owner();
        UUID theirs = farm;
        farm = here;
        assertThat(delete(id, null, stranger)).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(close(true, stranger)).hasStatus(HttpStatus.FORBIDDEN);
        farm = theirs;
        assertThat(delete(id, null, stranger)).as("through their own farm").hasStatus(HttpStatus.NOT_FOUND);
        farm = here;
        assertThat(count()).isEqualTo(1);
    }

    @Test
    void onlyTheFarmsKeyMakesAnOwnerAndReplacingItShutsThemOut() {
        assertThat(claim("vl_wrong", farm)).hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(claim(key, UUID.randomUUID())).as("a key of another farm").hasStatus(HttpStatus.UNAUTHORIZED);

        String owner = owner();
        key = farms.replaceToken(farm, key);
        assertThat(close(true, owner)).hasStatus(HttpStatus.FORBIDDEN);
        owner = owner();
        assertThat(close(true, owner)).hasStatus(HttpStatus.NO_CONTENT);
        key = farms.resetToken(farm);
        assertThat(close(false, owner)).hasStatus(HttpStatus.FORBIDDEN);
    }

    @Test
    void remembersOnlySoManyOwners() {
        String first = owner();
        for (int i = 1; i < FarmOwners.MAX_OWNERS; i++) {
            owner();
        }
        assertThat(close(true, first)).hasStatus(HttpStatus.NO_CONTENT);
        owner();
        assertThat(close(false, first)).hasStatus(HttpStatus.FORBIDDEN);
    }

    @Test
    void refusesBadEntriesFloodsAndFarmsWithoutData() {
        assertThat(write(" ", "10.9.0.2")).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(write("x".repeat(301), "10.9.0.2")).hasStatus(HttpStatus.BAD_REQUEST);
        for (int i = 0; i < 5; i++) {
            assertThat(write("hi " + i, "10.9.0.2")).hasStatus(HttpStatus.CREATED);
        }
        assertThat(write("one more", "10.9.0.2")).hasStatus(HttpStatus.TOO_MANY_REQUESTS);

        farm = farms.create(null).farmId();
        assertThat(write("hi", "10.9.0.3")).hasStatus(HttpStatus.CONFLICT);
        farm = UUID.randomUUID();
        assertThat(write("hi", "10.9.0.3")).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(mvc.get().uri(url(""))).hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void onlyOwnersOfPlayedFarmsWrite() {
        assertThat(write("hi", "10.9.0.4", "wrong")).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(write("hi", "10.9.0.4", owner())).as("the visited farm's").hasStatus(HttpStatus.FORBIDDEN);
        visitor = farms.create("New").farmId();
        assertThat(write("hi", "10.9.0.4")).as("no data yet").hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(count()).isZero();
    }

    @Test
    void goesWithTheFarm() {
        written("hi");
        owner();
        farms.delete(farm);
        assertThat(count()).isZero();
        assertThat(jdbc.sql("SELECT count(*) FROM farm_owners WHERE farm_id = ?").param(farm).query(Long.class).single()).isZero();
    }

    private String url(String path) {
        return "/api/farms/" + farm + "/guestbook" + path;
    }

    private long count() {
        return jdbc.sql("SELECT count(*) FROM guestbook_entries WHERE farm_id = ?").param(farm).query(Long.class).single();
    }

    private MvcTestResult write(String body, String client) {
        return write(body, client, owners.add(visitor));
    }

    private MvcTestResult write(String body, String client, String ownerToken) {
        return mvc.post().uri(url("")).with(request -> {
            request.setRemoteAddr(client);
            return request;
        }).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("writerId", visitor, "body", body)))
                .header(FarmOwners.TOKEN_HEADER, ownerToken).exchange();
    }

    private JsonNode written(String body) {
        MvcTestResult result = write(body, "10.8.0." + ++visitors);
        assertThat(result).hasStatus(HttpStatus.CREATED);
        return json.readTree(result.getResponse().getContentAsByteArray());
    }

    private MvcTestResult delete(String id, String deleteToken, String ownerToken) {
        var request = mvc.delete().uri(url("/" + id));
        if (deleteToken != null) {
            request.header(GuestbookController.DELETE_TOKEN_HEADER, deleteToken);
        }
        if (ownerToken != null) {
            request.header(FarmOwners.TOKEN_HEADER, ownerToken);
        }
        return request.exchange();
    }

    private MvcTestResult close(boolean closed, String ownerToken) {
        var request = mvc.put().uri(url("/closed")).contentType(MediaType.APPLICATION_JSON).content("{\"closed\":" + closed + "}");
        return (ownerToken == null ? request : request.header(FarmOwners.TOKEN_HEADER, ownerToken)).exchange();
    }

    private MvcTestResult claim(String key, UUID farmId) {
        return mvc.post().uri("/api/ingest/owner?farmId=" + farmId).header("Authorization", "Bearer " + key).exchange();
    }

    private String owner() {
        MvcTestResult result = claim(key, farm);
        assertThat(result).hasStatusOk();
        return json.readTree(result.getResponse().getContentAsByteArray()).get("ownerToken").asString();
    }
}
