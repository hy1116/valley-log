package com.valleylog.farm;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.util.UUID;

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

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class FarmPhotosIntegrationTest {

    private static final String DATE = "?year=1&season=fall&day=26";

    @Autowired MockMvcTester mvc;
    @Autowired JdbcClient jdbc;
    @Autowired FarmService farms;
    @Autowired FarmOwners owners;

    private UUID farm;
    private String key;

    @BeforeEach
    void createFarm() {
        var created = farms.create("Mint");
        farm = created.farmId();
        key = created.ingestToken();
    }

    private MvcTestResult put(String query, byte[] image) {
        return mvc.put().uri("/api/ingest/photo" + query).header("Authorization", "Bearer " + key)
                .contentType(MediaType.IMAGE_JPEG).content(image).exchange();
    }

    private MvcTestResult get() {
        return mvc.get().uri("/api/farms/{id}/photo", farm).exchange();
    }

    private MvcTestResult setOff(boolean off, String owner) {
        return mvc.put().uri("/api/farms/{id}/photo/off", farm).header(FarmOwners.TOKEN_HEADER, owner)
                .contentType(MediaType.APPLICATION_JSON).content("{\"off\": " + off + "}").exchange();
    }

    private long stored() {
        return jdbc.sql("SELECT count(*) FROM farm_photos WHERE farm_id = ?").param(farm).query(Long.class).single();
    }

    @Test
    void keepsOnlyTheLatestPhotoAndDeletesItWithTheFarm() throws IOException {
        assertThat(get()).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(put(DATE, FarmPhotosTest.image("jpg", 20, 10))).hasStatus(HttpStatus.NO_CONTENT);
        byte[] latest = FarmPhotosTest.image("jpg", 40, 30);
        assertThat(put("?year=2&season=spring&day=3", latest)).hasStatus(HttpStatus.NO_CONTENT);

        assertThat(stored()).isOne();
        assertThat(get()).hasStatusOk().hasContentType(MediaType.IMAGE_JPEG).body().isEqualTo(latest);
        assertThat(mvc.get().uri("/api/farms/{id}", farm)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.photo.date.year", v -> v.assertThat().isEqualTo(2))
                .hasPathSatisfying("$.photo.date.season", v -> v.assertThat().isEqualTo("spring"))
                .hasPathSatisfying("$.photo.receivedAt", v -> v.assertThat().isNotNull())
                .hasPathSatisfying("$.photoOff", v -> v.assertThat().isEqualTo(false));

        farms.delete(farm);
        assertThat(stored()).isZero();
        assertThat(get()).hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void refusesOtherFilesAndStrangers() throws IOException {
        byte[] photo = FarmPhotosTest.image("jpg", 20, 10);
        assertThat(put(DATE, FarmPhotosTest.image("png", 20, 10))).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(put("", photo)).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(mvc.put().uri("/api/ingest/photo" + DATE).contentType(MediaType.IMAGE_JPEG).content(photo))
                .hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(stored()).isZero();
    }

    @Test
    void limitsHowOftenAFarmSendsPhotos() throws IOException {
        byte[] photo = FarmPhotosTest.image("jpg", 20, 10);
        for (int i = 0; i < FarmPhotos.MAX_PER_HOUR; i++) {
            assertThat(put(DATE, photo)).hasStatus(HttpStatus.NO_CONTENT);
        }
        assertThat(put(DATE, photo)).hasStatus(HttpStatus.TOO_MANY_REQUESTS);
    }

    @Test
    void ownerTurnsPhotosOff() throws IOException {
        byte[] photo = FarmPhotosTest.image("jpg", 20, 10);
        put(DATE, photo);
        String owner = owners.add(farm);

        assertThat(setOff(true, "guess")).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(stored()).isOne();
        assertThat(setOff(true, owner)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(stored()).isZero();
        assertThat(put(DATE, photo)).hasStatus(HttpStatus.CONFLICT);
        assertThat(mvc.get().uri("/api/farms/{id}", farm)).bodyJson()
                .hasPathSatisfying("$.photo", v -> v.assertThat().isNull())
                .hasPathSatisfying("$.photoOff", v -> v.assertThat().isEqualTo(true));

        assertThat(setOff(false, owner)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(put(DATE, photo)).hasStatus(HttpStatus.NO_CONTENT);
    }
}
