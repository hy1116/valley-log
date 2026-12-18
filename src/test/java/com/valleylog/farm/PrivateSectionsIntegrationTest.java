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
class PrivateSectionsIntegrationTest {

    private static final long HANA = 42;

    @Autowired MockMvcTester mvc;
    @Autowired FarmService farms;
    @Autowired FarmOwners owners;

    private UUID farm;
    private String owner;

    @BeforeEach
    void farm() {
        var created = farms.create("Mint");
        farm = created.farmId();
        owner = owners.add(farm);
        assertThat(mvc.put().uri("/api/ingest/snapshot").header("Authorization", "Bearer " + created.ingestToken())
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"date": {"year": 1, "season": "spring", "day": 3}, "museumDonations": [],
                         "itemsOwned": {"24": [3, 0, 2, 0]},
                         "itemNames": {"A.Mod_Item": "모드 아이템"},
                         "storages": [{"kind": "fridge", "place": "농가", "items": {"24": 5}}],
                         "mods": [{"id": "Pathoschild.LookupAnything", "name": "Lookup Anything", "version": "1.49.0"}],
                         "farmers": [{"uniqueId": %d, "name": "Hana", "host": true, "money": 5, "totalMoneyEarned": 10,
                                      "fishCaught": {}, "friendshipPoints": {}, "cookingRecipesKnown": [], "recipesCooked": {}}]}"""
                        .formatted(HANA))).hasStatusOk();
        assertThat(mvc.post().uri("/api/farms/{id}/goals", farm).header(FarmOwners.TOKEN_HEADER, owner)
                .contentType(MediaType.APPLICATION_JSON).content("{\"farmerId\": %d, \"section\": \"fish\", \"itemId\": \"128\"}".formatted(HANA)))
                .hasStatus(HttpStatus.CREATED);
    }

    private MvcTestResult setPrivate(String sections, String token) {
        return mvc.put().uri("/api/farms/{id}/private-sections", farm).header(FarmOwners.TOKEN_HEADER, token)
                .contentType(MediaType.APPLICATION_JSON).content("{\"sections\": " + sections + "}").exchange();
    }

    private MvcTestResult view(String token) {
        var request = mvc.get().uri("/api/farms/{id}", farm);
        return (token == null ? request : request.header(FarmOwners.TOKEN_HEADER, token)).exchange();
    }

    private MvcTestResult goals(String token) {
        var request = mvc.get().uri("/api/farms/{id}/goals", farm);
        return (token == null ? request : request.header(FarmOwners.TOKEN_HEADER, token)).exchange();
    }

    @Test
    void everythingIsPublicUntilTheOwnerHidesIt() {
        assertThat(view(null)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.privateSections", v -> v.assertThat().asList().isEmpty())
                .hasPathSatisfying("$.progress.itemsOwned.24[0]", v -> v.assertThat().isEqualTo(3))
                .hasPathSatisfying("$.mods[0].id", v -> v.assertThat().isEqualTo("Pathoschild.LookupAnything"));
        assertThat(goals(null)).hasStatusOk().bodyJson().hasPathSatisfying("$", v -> v.assertThat().asList().hasSize(1));
    }

    @Test
    void onlyTheOwnerSeesHiddenSections() {
        assertThat(setPrivate("[\"storage\", \"mods\", \"goals\"]", "guess")).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(setPrivate("[\"mods\", \"storage\", \"goals\", \"mods\"]", owner)).hasStatus(HttpStatus.NO_CONTENT);

        assertThat(view(null)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.privateSections", v -> v.assertThat().asList().containsExactly("goals", "storage", "mods"))
                .hasPathSatisfying("$.progress.itemsOwned", v -> v.assertThat().isNull())
                .hasPathSatisfying("$.progress.itemNames", v -> v.assertThat().isNull())
                .hasPathSatisfying("$.progress.storages", v -> v.assertThat().isNull())
                .hasPathSatisfying("$.mods", v -> v.assertThat().isNull())
                .hasPathSatisfying("$.progress.farmers[0].money", v -> v.assertThat().isEqualTo(5));
        assertThat(view("guess")).bodyJson().hasPathSatisfying("$.mods", v -> v.assertThat().isNull());
        assertThat(goals(null)).hasStatusOk().bodyJson().hasPathSatisfying("$", v -> v.assertThat().asList().isEmpty());

        assertThat(view(owner)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.progress.itemsOwned.24[0]", v -> v.assertThat().isEqualTo(3))
                .hasPathSatisfying("$.progress.storages[0].items.24", v -> v.assertThat().isEqualTo(5))
                .hasPathSatisfying("$.mods[0].id", v -> v.assertThat().isEqualTo("Pathoschild.LookupAnything"));
        assertThat(goals(owner)).bodyJson().hasPathSatisfying("$", v -> v.assertThat().asList().hasSize(1));
    }

    @Test
    void hidesOnlyTheChosenSections() {
        assertThat(setPrivate("[\"storage\"]", owner)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(view(null)).bodyJson()
                .hasPathSatisfying("$.progress.itemsOwned", v -> v.assertThat().isNull())
                .hasPathSatisfying("$.mods[0].id", v -> v.assertThat().isEqualTo("Pathoschild.LookupAnything"));
        assertThat(goals(null)).bodyJson().hasPathSatisfying("$", v -> v.assertThat().asList().hasSize(1));

        assertThat(setPrivate("[]", owner)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(view(null)).bodyJson().hasPathSatisfying("$.progress.itemsOwned.24[0]", v -> v.assertThat().isEqualTo(3));
    }

    @Test
    void refusesOtherSections() {
        assertThat(setPrivate("[\"fish\"]", owner)).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(setPrivate("null", owner)).hasStatus(HttpStatus.BAD_REQUEST);
    }
}
