package com.valleylog.farm;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.valleylog.TestcontainersConfiguration;

@SpringBootTest
@Import(TestcontainersConfiguration.class)
class UnlinkedFarmsIntegrationTest {

    @Autowired UnlinkedFarms unlinked;
    @Autowired FarmService farms;
    @Autowired JdbcClient jdbc;

    private UUID farm(int daysOld) {
        UUID id = farms.create(null).farmId();
        jdbc.sql("UPDATE farms SET created_at = now() - make_interval(days => ?) WHERE id = ?").params(daysOld, id).update();
        return id;
    }

    private void downloaded(UUID id, int daysAgo) {
        jdbc.sql("INSERT INTO access_log (at, kind, farm_id, client) VALUES (now() - make_interval(days => ?), 'MOD_DOWNLOADED', ?, '9.9.9.9')")
                .params(daysAgo, id).update();
    }

    private boolean exists(UUID id) {
        return jdbc.sql("SELECT count(*) FROM farms WHERE id = ?").param(id).query(Long.class).single() == 1;
    }

    @Test
    void deletesOnlyOldFarmsThatNeverGotData() {
        UUID old = farm(31);
        downloaded(old, 31);
        UUID recent = farm(29);
        UUID again = farm(60);
        downloaded(again, 5);
        UUID linked = farm(60);
        jdbc.sql("UPDATE farms SET linked_at = now() - interval '50 days', snapshot = '{}' WHERE id = ?").param(linked).update();
        UUID save = farm(60);
        jdbc.sql("UPDATE farms SET snapshot = '{}' WHERE id = ?").param(save).update();

        unlinked.deleteOld();

        assertThat(exists(old)).isFalse();
        assertThat(exists(recent)).isTrue();
        assertThat(exists(again)).isTrue();
        assertThat(exists(linked)).isTrue();
        assertThat(exists(save)).isTrue();
    }
}
