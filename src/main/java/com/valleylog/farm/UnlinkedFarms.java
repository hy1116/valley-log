package com.valleylog.farm;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Deletes farms, and so their keys, that never got any data within 30 days: the mod was downloaded but not used.
 * Downloading it again, or anything else the access log has on the farm, starts the 30 days anew. The site tells
 * players about this where they download the mod.
 */
@Component
class UnlinkedFarms {

    /** Not longer than the access log goes back (AccessLog.KEPT), which tells when a farm was last used. */
    static final Duration KEPT = Duration.ofDays(30);

    private static final Logger log = LoggerFactory.getLogger(UnlinkedFarms.class);

    private final JdbcClient jdbc;
    private final Clock clock;

    UnlinkedFarms(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Scheduled(initialDelay = 1, fixedDelay = 6 * 60, timeUnit = TimeUnit.MINUTES)
    void deleteOld() {
        OffsetDateTime cutoff = clock.instant().minus(KEPT).atOffset(ZoneOffset.UTC);
        int deleted = jdbc.sql("""
                DELETE FROM farms f
                WHERE f.created_at < :cutoff AND f.linked_at IS NULL AND f.snapshot IS NULL
                  AND NOT EXISTS (SELECT 1 FROM access_log a WHERE a.farm_id = f.id AND a.at >= :cutoff)""")
                .param("cutoff", cutoff).update();
        if (deleted > 0) {
            log.info("Deleted {} farms that were never linked", deleted);
        }
    }
}
