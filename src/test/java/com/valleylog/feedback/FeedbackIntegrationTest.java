package com.valleylog.feedback;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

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

import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class FeedbackIntegrationTest {

    @Autowired MockMvcTester mvc;
    @Autowired FeedbackRepository feedback;
    @Autowired FeedbackRetention retention;
    @Autowired JdbcClient jdbc;
    @Autowired JsonMapper json;

    @BeforeEach
    void clear() {
        feedback.deleteAll();
    }

    private MvcTestResult send(String client, String content) {
        return mvc.post().uri("/api/feedback").contentType(MediaType.APPLICATION_JSON)
                .with(r -> { r.setRemoteAddr(client); return r; })
                .content(content).exchange();
    }

    @Test
    void storesFeedback() {
        assertThat(send("10.0.2.1", """
                {"category": "bug", "body": " 낚시 탭이 안 열려요 ", "contact": " ", "page": "/guides"}
                """)).hasStatus(HttpStatus.CREATED);

        assertThat(feedback.findAll()).singleElement().satisfies(f -> {
            assertThat(f.getCategory()).isEqualTo("bug");
            assertThat(f.getBody()).isEqualTo("낚시 탭이 안 열려요");
            assertThat(f.getContact()).isNull();
            assertThat(f.getPage()).isEqualTo("/guides");
        });
        assertThat(mvc.get().uri("/api/feedback")).hasStatus(HttpStatus.METHOD_NOT_ALLOWED);
    }

    @Test
    void showsTheReplyOnlyToTheSender() {
        String token = token(send("10.0.2.5", "{\"category\": \"bug\", \"body\": \"mine\", \"contact\": \"a@example.com\"}"));
        String other = token(send("10.0.2.5", "{\"category\": \"bug\", \"body\": \"theirs\"}"));
        jdbc.sql("INSERT INTO feedback (id, category, body, created_at) VALUES (gen_random_uuid(), 'bug', 'before replies', now())").update();
        assertThat(mine(token)).bodyJson()
                .hasPathSatisfying("$.length()", v -> v.assertThat().isEqualTo(1))
                .hasPathSatisfying("$[0].reply", v -> v.assertThat().isNull());

        jdbc.sql("UPDATE feedback SET reply = 'fixed', replied_at = now() WHERE body = 'mine'").update();
        assertThat(mine(token)).bodyJson()
                .hasPathSatisfying("$[0].body", v -> v.assertThat().isEqualTo("mine"))
                .hasPathSatisfying("$[0].reply", v -> v.assertThat().isEqualTo("fixed"))
                .doesNotHavePath("$[0].contact");
        assertThat(mine(other)).bodyJson().hasPathSatisfying("$[0].body", v -> v.assertThat().isEqualTo("theirs"));
        assertThat(mine("wrong")).bodyJson().hasPathSatisfying("$.length()", v -> v.assertThat().isEqualTo(0));
        assertThat(mvc.post().uri("/api/feedback/mine").contentType(MediaType.APPLICATION_JSON).content("{\"tokens\": [null]}"))
                .hasStatus(HttpStatus.BAD_REQUEST);
    }

    private String token(MvcTestResult sent) {
        assertThat(sent).hasStatus(HttpStatus.CREATED);
        return json.readTree(sent.getResponse().getContentAsByteArray()).get("token").asString();
    }

    private MvcTestResult mine(String token) {
        MvcTestResult result = mvc.post().uri("/api/feedback/mine").contentType(MediaType.APPLICATION_JSON)
                .content("{\"tokens\": [\"" + token + "\"]}").exchange();
        assertThat(result).hasStatusOk();
        return result;
    }

    @Test
    void rejectsInvalidFeedback() {
        assertThat(send("10.0.2.2", "{\"category\": \"spam\", \"body\": \"b\"}")).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(send("10.0.2.2", "{\"body\": \"b\"}")).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(send("10.0.2.2", "{\"category\": \"idea\", \"body\": \" \"}")).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(feedback.count()).isZero();
    }

    @Test
    void takesOnlyEmailAddressesAndForgetsThemAfterSixMonths() {
        for (String contact : new String[] {"discord#1234", "010-1234-5678", "a@b", "a b@example.com"}) {
            assertThat(send("10.0.2.4", "{\"category\": \"idea\", \"body\": \"b\", \"contact\": \"" + contact + "\"}"))
                    .as(contact).hasStatus(HttpStatus.BAD_REQUEST);
        }
        for (String name : new String[] {"old", "new"}) {
            assertThat(send("10.0.2.4", "{\"category\": \"idea\", \"body\": \"" + name + "\", \"contact\": \" " + name + "@example.com \"}"))
                    .hasStatus(HttpStatus.CREATED);
        }
        jdbc.sql("UPDATE feedback SET created_at = now() - interval '6 months 1 day' WHERE body = 'old'").update();
        jdbc.sql("UPDATE feedback SET created_at = now() - interval '5 months' WHERE body = 'new'").update();
        retention.forgetEmails();
        assertThat(feedback.findAll()).extracting(Feedback::getBody, Feedback::getContact)
                .containsExactlyInAnyOrder(tuple("old", null), tuple("new", "new@example.com"));
    }

    @Test
    void limitsHowFastOneClientCanSend() {
        String message = "{\"category\": \"other\", \"body\": \"hi\"}";
        for (int i = 0; i < 5; i++) {
            assertThat(send("10.0.2.3", message)).hasStatus(HttpStatus.CREATED);
        }
        assertThat(send("10.0.2.3", message)).hasStatus(HttpStatus.TOO_MANY_REQUESTS);
    }
}
