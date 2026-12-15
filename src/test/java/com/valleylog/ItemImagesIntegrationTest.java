package com.valleylog;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ItemImagesIntegrationTest {

    @TempDir static Path dir;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("valleylog.item-images.dir", () -> dir.resolve("item images").toString());
    }

    @Autowired MockMvcTester mvc;

    @Test
    void servesImagesAddedWhileRunningAndNothingElse() throws IOException {
        assertThat(mvc.get().uri("/api/item-images/128.png")).hasStatus(HttpStatus.NOT_FOUND);

        Files.createDirectories(dir.resolve("item images"));
        Files.write(dir.resolve("item images/128.png"), new byte[] {1, 2, 3});
        Files.writeString(dir.resolve("webhook-secret"), "secret");

        assertThat(mvc.get().uri("/api/item-images/128.png")).hasStatusOk().hasContentType("image/png");
        assertThat(mvc.get().uri("/api/item-images/../webhook-secret")).hasStatus(HttpStatus.NOT_FOUND);
    }
}
