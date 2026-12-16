package com.valleylog;

import java.time.Clock;
import java.time.Duration;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import jakarta.servlet.http.HttpServletRequest;

/**
 * 어떤 주소에서 무엇을 바꿨는지 30일 동안 기억해서 악용과 유출된 농장 열쇠를 추적한다. 페이지를 보는 것과
 * 열쇠는 기록하지 않는다. 운영자는 {@code scripts/access-log.sh}로 읽는다. 기록하지 못하면 로그만 남기고
 * 건너뛰며, 요청을 실패시키지 않는다. 트랜잭션 밖에서 부른다.
 */
@Component
public class AccessLog {

    public enum Kind {
        /** detail은 함께 내려받은 모드의 설치 ID. 다운로드에 실패했으면 null. */
        FARM_CREATED,
        MOD_DOWNLOADED, KEY_REPLACED, SAVE_UPLOADED,
        /** 농장이 전과 다른 주소에서 동기화했다. detail은 이전 주소. */
        SYNC_ADDRESS,
        COMMENT_CREATED, COMMENT_DELETED, GUIDE_CREATED, GUIDE_UPDATED, GUIDE_DELETED,
        GUESTBOOK_CREATED, GUESTBOOK_DELETED,
        /** 주인이 방명록을 닫거나 열었다. 어느 쪽인지는 detail에 있다. */
        GUESTBOOK_CHANGED,
        /** 운영자가 지웠다. */
        FARM_DELETED,
        KEY_REJECTED, RATE_LIMITED
    }

    /** 사이트의 개인정보 처리방침에서 약속한 기간이다. */
    static final Duration KEPT = Duration.ofDays(30);
    static final int MAX_REFUSALS_PER_HOUR = 1000;
    private static final int MAX_DETAIL = 200;
    /** 사이트는 농장을 만든 직후에 모드를 내려받는다. */
    private static final Duration SAME_VISIT = Duration.ofMinutes(1);

    private static final Logger log = LoggerFactory.getLogger(AccessLog.class);

    private final JdbcClient jdbc;
    private final Clock clock;
    /** 거절된 요청은 한꺼번에 몰릴 수 있다. 방문자·종류·10분마다 하나만, 전체로도 너무 많지 않게 남긴다. */
    private final RateLimiter refusalsPerVisitor;
    private final RateLimiter refusals;
    private final Map<UUID, String> syncedFrom = new ConcurrentHashMap<>();

    AccessLog(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
        this.refusalsPerVisitor = new RateLimiter(clock, 1, Duration.ofMinutes(10)) {};
        this.refusals = new RateLimiter(clock, MAX_REFUSALS_PER_HOUR, Duration.ofHours(1)) {};
    }

    public void record(Kind kind, UUID farmId, HttpServletRequest request, String detail) {
        try {
            insert(kind, farmId, ClientAddress.of(request), detail);
        } catch (RuntimeException e) {
            log.warn("Could not record {}", kind, e);
        }
    }

    /** 농장을 만들 때 함께 하는 다운로드는 그 기록을 완성하고, 나중에 한 것은 따로 기록한다. */
    public void modDownloaded(UUID farmId, HttpServletRequest request, String installId) {
        try {
            String client = ClientAddress.of(request);
            int completed = jdbc.sql("UPDATE access_log SET detail = ? WHERE farm_id = ? AND kind = ? AND client = ? AND detail IS NULL AND at > ?")
                    .params(installId, farmId, Kind.FARM_CREATED.name(), client,
                            clock.instant().minus(SAME_VISIT).atOffset(ZoneOffset.UTC))
                    .update();
            if (completed == 0) {
                insert(Kind.MOD_DOWNLOADED, farmId, client, installId);
            }
        } catch (RuntimeException e) {
            log.warn("Could not record {}", Kind.MOD_DOWNLOADED, e);
        }
    }

    /** 거절된 요청. */
    void refused(Kind kind, HttpServletRequest request) {
        if (refusalsPerVisitor.tryAcquire(kind + " " + ClientAddress.of(request)) && refusals.tryAcquire("all")) {
            record(kind, null, request, request.getMethod() + " " + request.getRequestURI());
        }
    }

    /** 모드는 몇 초마다 동기화하므로 주소가 바뀔 때만 기록한다. */
    public void synced(UUID farmId, HttpServletRequest request) {
        String client = ClientAddress.of(request);
        if (client.equals(syncedFrom.get(farmId))) {
            return;
        }
        try {
            String before = jdbc.sql("SELECT client FROM access_log WHERE farm_id = ? AND kind = ? ORDER BY id DESC LIMIT 1")
                    .params(farmId, Kind.SYNC_ADDRESS.name()).query(String.class).optional().orElse(null);
            if (!client.equals(before)) {
                insert(Kind.SYNC_ADDRESS, farmId, client, before);
            }
            syncedFrom.put(farmId, client);
        } catch (RuntimeException e) {
            log.warn("Could not record {}", Kind.SYNC_ADDRESS, e);
        }
    }

    @Scheduled(initialDelay = 1, fixedDelay = 6 * 60, timeUnit = TimeUnit.MINUTES)
    void deleteOld() {
        int deleted = jdbc.sql("DELETE FROM access_log WHERE at < ?")
                .param(clock.instant().minus(KEPT).atOffset(ZoneOffset.UTC)).update();
        if (deleted > 0) {
            // 농장이 지금도 동기화하는 주소가 섞여 있을 수 있다. 그 주소는 새로 기록된다.
            syncedFrom.clear();
        }
    }

    private void insert(Kind kind, UUID farmId, String client, String detail) {
        jdbc.sql("INSERT INTO access_log (at, kind, farm_id, client, detail) VALUES (:at, :kind, :farm, :client, :detail)")
                .param("at", clock.instant().atOffset(ZoneOffset.UTC))
                .param("kind", kind.name())
                .param("farm", farmId, java.sql.Types.OTHER)
                .param("client", client)
                .param("detail", detail == null || detail.length() <= MAX_DETAIL ? detail : detail.substring(0, MAX_DETAIL),
                        java.sql.Types.VARCHAR)
                .update();
    }
}
