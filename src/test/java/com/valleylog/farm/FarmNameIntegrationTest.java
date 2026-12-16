package com.valleylog.farm;

import static org.assertj.core.api.Assertions.assertThat;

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

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class FarmNameIntegrationTest {

    @Autowired MockMvcTester mvc;
    @Autowired FarmService farms;
    @Autowired FarmOwners owners;

    private UUID farm;
    private String owner;

    @BeforeEach
    void farm() {
        var created = farms.create(null);
        farm = created.farmId();
        owner = owners.add(farm);
        assertThat(mvc.put().uri("/api/ingest/snapshot").header("Authorization", "Bearer " + created.ingestToken())
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"gameVersion": "1.6.15", "farmName": "Mint", "date": {"year": 1, "season": "fall", "day": 26},
                         "museumDonations": [], "farmers": [{"uniqueId": 1, "name": "Hana", "host": true, "money": 5,
                          "totalMoneyEarned": 10, "fishCaught": {}, "friendshipPoints": {}, "cookingRecipesKnown": [],
                          "recipesCooked": {}}]}""")).hasStatusOk();
    }

    private MvcTestResult rename(String json, String token) {
        return mvc.put().uri("/api/farms/{id}/name", farm).header(FarmOwners.TOKEN_HEADER, token)
                .contentType(MediaType.APPLICATION_JSON).content(json).exchange();
    }

    private void assertName(String name) {
        assertThat(mvc.get().uri("/api/farms/{id}", farm)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.name", v -> v.assertThat().isEqualTo(name))
                .hasPathSatisfying("$.progress.farmName", v -> v.assertThat().isEqualTo("Mint"));
    }

    @Test
    void ownerRenamesAndGoesBackToTheNameInTheGame() {
        assertName("Mint");
        assertThat(rename("{\"name\": \" 도토리 \"}", owner)).hasStatus(HttpStatus.NO_CONTENT);
        assertName("도토리");
        assertThat(owners.writerName(farm, owner)).isEqualTo("도토리");

        assertThat(rename("{\"name\": null}", owner)).hasStatus(HttpStatus.NO_CONTENT);
        assertName("Mint");
        assertThat(owners.writerName(farm, owner)).isEqualTo("Mint");
    }

    @Test
    void refusesOthersAndLongNames() {
        assertThat(rename("{\"name\": \"Stolen\"}", "guess")).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(rename("{\"name\": \"Stolen\"}", owners.add(farms.create(null).farmId()))).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(mvc.put().uri("/api/farms/{id}/name", farm).contentType(MediaType.APPLICATION_JSON).content("{\"name\": \"Stolen\"}"))
                .hasStatus(HttpStatus.FORBIDDEN);
        assertThat(rename("{\"name\": \"" + "a".repeat(31) + "\"}", owner)).hasStatus(HttpStatus.BAD_REQUEST);
        assertName("Mint");
    }
}
