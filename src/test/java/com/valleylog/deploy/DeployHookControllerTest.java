package com.valleylog.deploy;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import tools.jackson.databind.json.JsonMapper;

class DeployHookControllerTest {

    private static final String MAIN = "{\"ref\": \"refs/heads/main\"}";

    @TempDir Path dir;
    private MockMvcTester mvc;

    @BeforeEach
    void setUp() throws IOException {
        Files.writeString(dir.resolve(DeployHookController.SECRET_FILE), "s3cret\n");
        mvc = MockMvcTester.of(new DeployHookController(dir.toString(), new JsonMapper()));
    }

    private MvcTestResult send(String event, String body, String signature) {
        return mvc.post().uri("/api/deploy-hook").contentType(MediaType.APPLICATION_JSON)
                .header("X-GitHub-Event", event).header("X-Hub-Signature-256", signature).content(body).exchange();
    }

    private static String signed(String body) {
        return DeployHookController.sign("s3cret", body.getBytes(StandardCharsets.UTF_8));
    }

    private boolean requested() {
        return Files.exists(dir.resolve(DeployHookController.TRIGGER_FILE));
    }

    @Test
    void signsLikeGitHub() {
        // The example in GitHub's "Validating webhook deliveries".
        assertThat(DeployHookController.sign("It's a Secret to Everybody", "Hello, World!".getBytes(StandardCharsets.UTF_8)))
                .isEqualTo("sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17");
    }

    @Test
    void requestsDeployForPushToMain() {
        assertThat(send("push", MAIN, signed(MAIN))).hasStatus(HttpStatus.ACCEPTED);
        assertThat(requested()).isTrue();
    }

    @Test
    void ignoresOtherBranchesAndEvents() {
        String branch = "{\"ref\": \"refs/heads/wip\"}";
        assertThat(send("push", branch, signed(branch))).hasStatusOk();
        assertThat(send("ping", MAIN, signed(MAIN))).hasStatusOk();
        assertThat(requested()).isFalse();
    }

    @Test
    void rejectsMissingOrWrongSignature() {
        assertThat(send("push", MAIN, signed("other"))).hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(mvc.post().uri("/api/deploy-hook").header("X-GitHub-Event", "push").content(MAIN))
                .hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(requested()).isFalse();
    }

    @Test
    void isOffWithoutConfiguration() {
        var off = MockMvcTester.of(new DeployHookController("", new JsonMapper()));
        assertThat(off.post().uri("/api/deploy-hook").content(MAIN)).hasStatus(HttpStatus.NOT_FOUND);
    }
}
