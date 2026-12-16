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
 * 30일 안에 데이터를 한 번도 받지 못한 농장과 그 열쇠를 지운다. 모드를 내려받고 쓰지 않은 경우다.
 * 다시 내려받거나 접속 기록에 농장에 관한 다른 일이 남으면 30일을 새로 센다. 사이트에서는
 * 모드를 내려받는 곳에서 이를 알려 준다.
 */
@Component
class UnlinkedFarms {

    /** 농장을 마지막으로 쓴 때를 접속 기록으로 알아내므로, 기록 보관 기간(AccessLog.KEPT)보다 길면 안 된다. */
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
