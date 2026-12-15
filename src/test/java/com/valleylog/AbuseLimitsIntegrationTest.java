package com.valleylog;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(properties = {"valleylog.limits.farms-per-hour=2", "valleylog.limits.save-uploads-per-hour=1"})
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class AbuseLimitsIntegrationTest {

    @Autowired MockMvcTester mvc;
    @Autowired JsonMapper json;

    private MvcTestResult createFarm(String client, String forwardedFor) {
        return mvc.post().uri("/api/farms").header("CF-Connecting-IP", client)
                .header("X-Forwarded-For", forwardedFor).exchange();
    }

    @Test
    void limitsFarmsPerVisitorWhateverTheyForward() {
        assertThat(createFarm("9.9.1.1", "1.1.1.1")).hasStatus(HttpStatus.CREATED);
        assertThat(createFarm("9.9.1.1", "1.1.1.2")).hasStatus(HttpStatus.CREATED);
        assertThat(createFarm("9.9.1.1", "1.1.1.3")).hasStatus(HttpStatus.TOO_MANY_REQUESTS);
        assertThat(createFarm("9.9.1.2", "1.1.1.1")).hasStatus(HttpStatus.CREATED);
    }

    @Test
    void limitsSaveUploads() {
        String token = json.readTree(createFarm("9.9.2.1", "1.1.1.1").getResponse().getContentAsByteArray())
                .get("ingestToken").asString();
        var save = new MockMultipartFile("file", "save", null, "<nope/>".getBytes());
        for (HttpStatus expected : new HttpStatus[] {HttpStatus.BAD_REQUEST, HttpStatus.TOO_MANY_REQUESTS}) {
            assertThat(mvc.post().uri("/api/ingest/save").multipart().file(save)
                    .header("CF-Connecting-IP", "9.9.2.1").header("Authorization", "Bearer " + token)).hasStatus(expected);
        }
    }

    @Test
    void refusesHugeJson() {
        assertThat(mvc.post().uri("/api/feedback").contentType(MediaType.APPLICATION_JSON)
                .content(new byte[BodySizeFilter.MAX_BYTES + 1])).hasStatus(HttpStatus.CONTENT_TOO_LARGE);
    }

    @Test
    void sendsSecurityHeaders() {
        assertThat(mvc.get().uri("/api/mod/latest")).headers()
                .hasValue("X-Frame-Options", "DENY")
                .hasValue("X-Content-Type-Options", "nosniff")
                .containsHeader("Content-Security-Policy");
    }
}
