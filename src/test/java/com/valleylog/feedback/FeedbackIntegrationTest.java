package com.valleylog.feedback;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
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

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class FeedbackIntegrationTest {

    @Autowired MockMvcTester mvc;
    @Autowired FeedbackRepository feedback;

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
    void storesFeedbackWithoutServingIt() {
        assertThat(send("10.0.2.1", """
                {"category": "bug", "body": " 낚시 탭이 안 열려요 ", "contact": " ", "page": "/guides"}
                """)).hasStatus(HttpStatus.NO_CONTENT);

        assertThat(feedback.findAll()).singleElement().satisfies(f -> {
            assertThat(f.getCategory()).isEqualTo("bug");
            assertThat(f.getBody()).isEqualTo("낚시 탭이 안 열려요");
            assertThat(f.getContact()).isNull();
            assertThat(f.getPage()).isEqualTo("/guides");
        });
        assertThat(mvc.get().uri("/api/feedback")).hasStatus(HttpStatus.METHOD_NOT_ALLOWED);
    }

    @Test
    void rejectsInvalidFeedback() {
        assertThat(send("10.0.2.2", "{\"category\": \"spam\", \"body\": \"b\"}")).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(send("10.0.2.2", "{\"body\": \"b\"}")).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(send("10.0.2.2", "{\"category\": \"idea\", \"body\": \" \"}")).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(feedback.count()).isZero();
    }

    @Test
    void limitsHowFastOneClientCanSend() {
        String message = "{\"category\": \"other\", \"body\": \"hi\"}";
        for (int i = 0; i < 5; i++) {
            assertThat(send("10.0.2.3", message)).hasStatus(HttpStatus.NO_CONTENT);
        }
        assertThat(send("10.0.2.3", message)).hasStatus(HttpStatus.TOO_MANY_REQUESTS);
    }
}
