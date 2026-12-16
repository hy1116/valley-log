package com.valleylog.guide;

import static org.assertj.core.api.Assertions.assertThat;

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
class GuideIntegrationTest {

    @Autowired MockMvcTester mvc;
    @Autowired JsonMapper json;
    @Autowired JdbcClient jdbc;
    @Autowired FarmService farms;
    @Autowired FarmOwners owners;

    @Test
    void writesSearchesEditsAndDeletesGuides() {
        var farm = farms.create("Mint").farmId();
        jdbc.sql("UPDATE farms SET snapshot = '{}' WHERE id = ?").param(farm).update();
        String anonymous = "{\"category\": \"fishing\", \"title\": \"t\", \"farmId\": \"" + farm + "\", \"body\": \"b\"}";
        assertThat(mvc.post().uri("/api/guides").contentType(MediaType.APPLICATION_JSON).content(anonymous)).hasStatus(HttpStatus.FORBIDDEN);
        MvcTestResult created = mvc.post().uri("/api/guides").contentType(MediaType.APPLICATION_JSON)
                .with(r -> { r.setRemoteAddr("10.0.1.1"); return r; })
                .header(FarmOwners.TOKEN_HEADER, owners.add(farm))
                .content("""
                        {"category": "fishing", "title": " 전설의 물고기 100%% 잡기 ", "farmId": "%s", "body": "비 오는 봄날 산 호수 통나무 옆"}
                        """.formatted(farm))
                .exchange();
        assertThat(created).hasStatus(HttpStatus.CREATED);
        JsonNode body = json.readTree(created.getResponse().getContentAsByteArray());
        String id = body.get("guide").get("id").asString();
        String token = body.get("editToken").asString();
        assertThat(body.get("guide").get("author").asString()).isEqualTo("Mint");
        assertThat(body.get("guide").get("title").asString()).isEqualTo("전설의 물고기 100% 잡기");

        assertThat(mvc.get().uri("/api/guides").param("q", "100%").param("category", "fishing")).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.items[0].id", v -> v.assertThat().isEqualTo(id))
                .hasPathSatisfying("$.items[0].comments", v -> v.assertThat().isEqualTo(0));
        assertThat(mvc.get().uri("/api/guides").param("q", "통나무").param("category", "farming")).bodyJson()
                .hasPathSatisfying("$.total", v -> v.assertThat().isEqualTo(0));

        assertThat(mvc.post().uri("/api/comments/guides/{id}", id).contentType(MediaType.APPLICATION_JSON)
                .header(FarmOwners.TOKEN_HEADER, owners.add(farm))
                .with(r -> { r.setRemoteAddr("10.0.1.2"); return r; })
                .content("{\"farmId\": \"" + farm + "\", \"body\": \"고마워요\"}")).hasStatus(HttpStatus.CREATED);
        assertThat(mvc.get().uri("/api/guides").param("q", "통나무")).bodyJson()
                .hasPathSatisfying("$.items[0].comments", v -> v.assertThat().isEqualTo(1));

        String comment = json.readTree(mvc.get().uri("/api/comments/guides/{id}", id).exchange().getResponse().getContentAsByteArray())
                .get(0).get("id").asString();
        assertThat(mvc.post().uri("/api/comments/guides/{id}", id).contentType(MediaType.APPLICATION_JSON)
                .header(FarmOwners.TOKEN_HEADER, owners.add(farm))
                .content("{\"farmId\": \"" + farm + "\", \"parentId\": \"" + comment + "\", \"body\": \"저도요\"}")).hasStatus(HttpStatus.CREATED);

        String change = "{\"category\": \"fishing\", \"title\": \"새 제목\", \"body\": \"새 내용\"}";
        assertThat(mvc.put().uri("/api/guides/{id}", id).header(GuideController.EDIT_TOKEN_HEADER, "wrong")
                .contentType(MediaType.APPLICATION_JSON).content(change)).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(mvc.put().uri("/api/guides/{id}", id).header(GuideController.EDIT_TOKEN_HEADER, token)
                .contentType(MediaType.APPLICATION_JSON).content(change)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.title", v -> v.assertThat().isEqualTo("새 제목"));

        assertThat(mvc.delete().uri("/api/guides/{id}", id).header(GuideController.EDIT_TOKEN_HEADER, token))
                .hasStatus(HttpStatus.NO_CONTENT);
        assertThat(mvc.get().uri("/api/guides/{id}", id)).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(mvc.get().uri("/api/comments/guides/{id}", id)).hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void rejectsUnknownCategory() {
        assertThat(mvc.post().uri("/api/guides").contentType(MediaType.APPLICATION_JSON)
                .content("{\"category\": \"spam\", \"title\": \"t\", \"farmId\": \"00000000-0000-0000-0000-000000000000\", \"body\": \"b\"}"))
                .hasStatus(HttpStatus.BAD_REQUEST);
    }
}
