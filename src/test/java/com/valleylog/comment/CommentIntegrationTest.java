package com.valleylog.comment;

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
class CommentIntegrationTest {

    @Autowired MockMvcTester mvc;
    @Autowired JsonMapper json;
    @Autowired JdbcClient jdbc;
    @Autowired FarmService farms;
    @Autowired FarmOwners owners;

    private UUID mint;

    @BeforeEach
    void farm() {
        mint = farms.create(null).farmId();
        jdbc.sql("UPDATE farms SET snapshot = '{\"farmName\": \"Mint\"}' WHERE id = ?").param(mint).update();
    }

    @Test
    void postsListsAndDeletesComments() {
        MvcTestResult created = post("/api/comments/fish/159", mint, "  비 오는 여름날 부두 끝에서 잡았어요  ", "10.0.0.1");
        assertThat(created).hasStatus(HttpStatus.CREATED);
        JsonNode body = json.readTree(created.getResponse().getContentAsByteArray());
        String id = body.get("comment").get("id").asString();
        String token = body.get("deleteToken").asString();

        assertThat(mvc.get().uri("/api/comments/fish/159"))
                .hasStatusOk()
                .bodyJson()
                .hasPathSatisfying("$[0].author", v -> v.assertThat().isEqualTo("Mint"))
                .hasPathSatisfying("$[0].body", v -> v.assertThat().isEqualTo("비 오는 여름날 부두 끝에서 잡았어요"))
                .doesNotHavePath("$[0].deleteTokenHash");
        assertThat(mvc.get().uri("/api/comments/fish/128")).bodyJson()
                .hasPathSatisfying("$.length()", v -> v.assertThat().isEqualTo(0));

        assertThat(mvc.delete().uri("/api/comments/{id}", id).header(CommentController.DELETE_TOKEN_HEADER, "wrong"))
                .hasStatus(HttpStatus.FORBIDDEN);
        assertThat(mvc.delete().uri("/api/comments/{id}", id).header(CommentController.DELETE_TOKEN_HEADER, token))
                .hasStatus(HttpStatus.NO_CONTENT);
        assertThat(mvc.get().uri("/api/comments/fish/159")).bodyJson()
                .hasPathSatisfying("$.length()", v -> v.assertThat().isEqualTo(0));
    }

    @Test
    void rejectsUnknownItemsAndInvalidComments() {
        assertThat(mvc.get().uri("/api/comments/fish/not-a-fish")).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(mvc.get().uri("/api/comments/weapons/1")).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(mvc.get().uri("/api/comments/items/24")).as("name tables have no pages").hasStatus(HttpStatus.NOT_FOUND);
        assertThat(post("/api/comments/fish/not-a-fish", mint, "hi", "10.0.0.2")).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(post("/api/comments/fish/128", mint, " ", "10.0.0.2")).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(post("/api/comments/fish/128", mint, "x".repeat(1001), "10.0.0.2")).hasStatus(HttpStatus.BAD_REQUEST);
    }

    @Test
    void limitsPostsPerClient() {
        for (int i = 0; i < CommentRateLimiter.MAX_PER_WINDOW; i++) {
            assertThat(post("/api/comments/cooking/223", mint, "comment " + i, "10.0.0.3")).hasStatus(HttpStatus.CREATED);
        }
        assertThat(post("/api/comments/cooking/223", mint, "one more", "10.0.0.3")).hasStatus(HttpStatus.TOO_MANY_REQUESTS);
    }

    @Test
    void onlyOwnersOfPlayedFarmsWrite() {
        UUID other = farms.create("Other").farmId();
        String uri = "/api/comments/fish/129";
        assertThat(post(uri, mint, null, "hi", "10.0.0.4")).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(post(uri, mint, "wrong", "hi", "10.0.0.4")).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(post(uri, mint, owners.add(other), "hi", "10.0.0.4")).as("another farm's").hasStatus(HttpStatus.FORBIDDEN);
        assertThat(post(uri, other, "hi", "10.0.0.4")).as("no data yet").hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
        assertThat(mvc.get().uri(uri)).bodyJson().hasPathSatisfying("$.length()", v -> v.assertThat().isEqualTo(0));

        String longName = "농".repeat(100);
        jdbc.sql("UPDATE farms SET snapshot = jsonb_build_object('farmName', ?::text) WHERE id = ?").params(longName, mint).update();
        assertThat(post(uri, mint, "hi", "10.0.0.4")).hasStatus(HttpStatus.CREATED);
        assertThat(mvc.get().uri(uri)).bodyJson()
                .hasPathSatisfying("$[0].author", v -> v.assertThat().isEqualTo(longName))
                .doesNotHavePath("$[0].farmId");
    }

    @Test
    void repliesOutliveTheCommentTheyAnswer() {
        String uri = "/api/comments/fish/130";
        JsonNode parent = created(reply(uri, null, "질문", "10.0.0.5"));
        String id = parent.get("comment").get("id").asString();
        JsonNode first = created(reply(uri, id, "답 1", "10.0.0.5"));
        JsonNode second = created(reply(uri, id, "답 2", "10.0.0.5"));
        String replyId = first.get("comment").get("id").asString();

        assertThat(reply(uri, replyId, "답의 답", "10.0.0.6")).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(reply("/api/comments/fish/131", id, "다른 항목", "10.0.0.6")).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(mvc.get().uri(uri)).bodyJson()
                .hasPathSatisfying("$.length()", v -> v.assertThat().isEqualTo(1))
                .hasPathSatisfying("$[0].replies[0].body", v -> v.assertThat().isEqualTo("답 1"))
                .hasPathSatisfying("$[0].replies[1].body", v -> v.assertThat().isEqualTo("답 2"));

        assertThat(delete(parent)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(delete(parent)).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(reply(uri, id, "늦은 답", "10.0.0.6")).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(mvc.get().uri(uri)).bodyJson()
                .hasPathSatisfying("$[0].deleted", v -> v.assertThat().isEqualTo(true))
                .hasPathSatisfying("$[0].author", v -> v.assertThat().isEqualTo(""))
                .hasPathSatisfying("$[0].body", v -> v.assertThat().isEqualTo(""))
                .hasPathSatisfying("$[0].replies.length()", v -> v.assertThat().isEqualTo(2));

        assertThat(delete(first)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(delete(second)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(mvc.get().uri(uri)).bodyJson().hasPathSatisfying("$.length()", v -> v.assertThat().isEqualTo(0));
    }

    private JsonNode created(MvcTestResult result) {
        assertThat(result).hasStatus(HttpStatus.CREATED);
        return json.readTree(result.getResponse().getContentAsByteArray());
    }

    private MvcTestResult delete(JsonNode created) {
        return mvc.delete().uri("/api/comments/{id}", created.get("comment").get("id").asString())
                .header(CommentController.DELETE_TOKEN_HEADER, created.get("deleteToken").asString()).exchange();
    }

    private MvcTestResult reply(String uri, String parent, String body, String clientIp) {
        return mvc.post().uri(uri).with(r -> { r.setRemoteAddr(clientIp); return r; })
                .header(FarmOwners.TOKEN_HEADER, owners.add(mint)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"farmId\":\"" + mint + "\",\"parentId\":" + (parent == null ? "null" : "\"" + parent + "\"")
                        + ",\"body\":\"" + body + "\"}").exchange();
    }

    private MvcTestResult post(String uri, UUID farm, String body, String clientIp) {
        return post(uri, farm, owners.add(farm), body, clientIp);
    }

    private MvcTestResult post(String uri, UUID farm, String ownerToken, String body, String clientIp) {
        var request = mvc.post().uri(uri)
                .with(r -> {
                    r.setRemoteAddr(clientIp);
                    return r;
                })
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("farmId", farm, "body", body)));
        return (ownerToken == null ? request : request.header(FarmOwners.TOKEN_HEADER, ownerToken)).exchange();
    }
}
