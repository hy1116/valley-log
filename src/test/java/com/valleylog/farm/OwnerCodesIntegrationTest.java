package com.valleylog.farm;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import java.util.UUID;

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

import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class OwnerCodesIntegrationTest {

    @Autowired MockMvcTester mvc;
    @Autowired JsonMapper json;
    @Autowired FarmService farms;
    @Autowired FarmOwners owners;

    private UUID farm;
    private String key;

    @BeforeEach
    void newFarm() {
        var created = farms.create("Mint");
        farm = created.farmId();
        key = created.ingestToken();
    }

    @Test
    void makesTheBrowserAnOwnerOnce() {
        String code = code();
        MvcTestResult result = redeem(farm, code);
        assertThat(result).hasStatusOk().headers().hasValue("Cache-Control", "no-store");
        String token = field(result, "ownerToken");
        assertThatCode(() -> owners.require(farm, token)).doesNotThrowAnyException();
        assertThat(redeem(farm, code)).as("second use").hasStatus(HttpStatus.FORBIDDEN);
    }

    @Test
    void needsTheKeyAndTheRightFarm() {
        assertThat(mvc.post().uri("/api/ingest/owner-code")).hasStatus(HttpStatus.UNAUTHORIZED);
        UUID other = farms.create("Other").farmId();
        String code = code();
        assertThat(redeem(other, code)).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(redeem(farm, "guess")).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(redeem(farm, "")).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(redeem(farm, code)).as("wrong tries do not use it up").hasStatusOk();
    }

    @Test
    void onlyTheLastCodeWorks() {
        String first = code();
        String second = code();
        assertThat(redeem(farm, first)).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(redeem(farm, second)).hasStatusOk();
    }

    @Test
    void replacingTheKeyCancelsTheCode() {
        String code = code();
        farms.replaceToken(farm, key);
        assertThat(redeem(farm, code)).hasStatus(HttpStatus.FORBIDDEN);
    }

    private String code() {
        MvcTestResult result = mvc.post().uri("/api/ingest/owner-code").header("Authorization", "Bearer " + key).exchange();
        assertThat(result).hasStatusOk();
        return field(result, "code");
    }

    private MvcTestResult redeem(UUID farmId, String code) {
        return mvc.post().uri("/api/farms/" + farmId + "/owner").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(new FarmOwnerController.OwnerCode(code))).exchange();
    }

    private String field(MvcTestResult result, String name) {
        return json.readTree(result.getResponse().getContentAsByteArray()).get(name).asString();
    }
}
