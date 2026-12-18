package com.valleylog;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class AppManifestControllerTest {

    private static final String FARM = "/farms/0b6f3c1e-5f7a-4c2d-9a8b-1c2d3e4f5a6b";

    @Autowired MockMvcTester mvc;

    @Test
    void startsAtTheFarmPageItWasAddedFrom() {
        assertThat(mvc.get().uri("/manifest.json").param("start", FARM + "/fish"))
                .hasStatusOk()
                .bodyJson().extractingPath("$.start_url").isEqualTo(FARM + "/fish");
    }

    @Test
    void startsAtTheHomePageWithoutAFarm() {
        assertThat(mvc.get().uri("/manifest.json"))
                .hasStatusOk()
                .hasContentType("application/manifest+json")
                .bodyJson().extractingPath("$.start_url").isEqualTo("/");
    }

    @Test
    void keepsOnlyTheFarmAndSection() {
        assertThat(AppManifestController.startUrl(FARM + "/museum/(O)128")).isEqualTo(FARM + "/museum");
        assertThat(AppManifestController.startUrl(FARM)).isEqualTo(FARM);
    }

    @Test
    void ignoresAnythingElse() {
        assertThat(AppManifestController.startUrl("https://example.com/farms/x")).isEqualTo("/");
        assertThat(AppManifestController.startUrl("//example.com")).isEqualTo("/");
        assertThat(AppManifestController.startUrl("/guides")).isEqualTo("/");
        assertThat(AppManifestController.startUrl("/farms/not-a-farm")).isEqualTo("/");
    }
}
