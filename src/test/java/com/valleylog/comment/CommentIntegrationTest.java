package com.valleylog.comment;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import com.valleylog.TestcontainersConfiguration;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class CommentIntegrationTest {

    @Autowired MockMvcTester mvc;
    @Autowired JsonMapper json;

    @Test
    void postsListsAndDeletesComments() {
        MvcTestResult created = post("/api/comments/fish/159", "Hana", "  비 오는 여름날 부두 끝에서 잡았어요  ", "10.0.0.1");
        assertThat(created).hasStatus(HttpStatus.CREATED);
        JsonNode body = json.readTree(created.getResponse().getContentAsByteArray());
        String id = body.get("comment").get("id").asString();
        String token = body.get("deleteToken").asString();

        assertThat(mvc.get().uri("/api/comments/fish/159"))
                .hasStatusOk()
                .bodyJson()
                .hasPathSatisfying("$[0].author", v -> v.assertThat().isEqualTo("Hana"))
                .hasPathSatisfying("$[0].body", v -> v.assertThat().isEqualTo("비 오는 여름날 부두 끝에서 잡았어요"))
                .hasPathSatisfying("$[0].deleteTokenHash", v -> v.assertThat().isNull());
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
        assertThat(post("/api/comments/fish/not-a-fish", "Hana", "hi", "10.0.0.2")).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(post("/api/comments/fish/128", " ", "hi", "10.0.0.2")).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(post("/api/comments/fish/128", "Hana", "x".repeat(1001), "10.0.0.2")).hasStatus(HttpStatus.BAD_REQUEST);
    }

    @Test
    void limitsPostsPerClient() {
        for (int i = 0; i < CommentRateLimiter.MAX_PER_WINDOW; i++) {
            assertThat(post("/api/comments/cooking/223", "Joon", "comment " + i, "10.0.0.3")).hasStatus(HttpStatus.CREATED);
        }
        assertThat(post("/api/comments/cooking/223", "Joon", "one more", "10.0.0.3")).hasStatus(HttpStatus.TOO_MANY_REQUESTS);
    }

    private MvcTestResult post(String uri, String author, String body, String clientIp) {
        String content = json.writeValueAsString(java.util.Map.of("author", author, "body", body));
        return mvc.post().uri(uri)
                .with(request -> {
                    request.setRemoteAddr(clientIp);
                    return request;
                })
                .contentType(MediaType.APPLICATION_JSON).content(content).exchange();
    }
}
