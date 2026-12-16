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
 * Remembers for 30 days which address changed something, to trace abuse and leaked farm keys. Looking at pages is not
 * recorded, and neither are keys. The operator reads it with {@code scripts/access-log.sh}. A record that cannot be
 * written is logged and skipped: it never fails the request. Call it outside of transactions.
 */
@Component
public class AccessLog {

    public enum Kind {
        /** The detail is the install id of the mod downloaded along with it; null if that failed. */
        FARM_CREATED,
        MOD_DOWNLOADED, KEY_REPLACED, SAVE_UPLOADED,
        /** A farm synced from another address than before; the detail is the one before. */
        SYNC_ADDRESS,
        COMMENT_CREATED, COMMENT_DELETED, GUIDE_CREATED, GUIDE_UPDATED, GUIDE_DELETED,
        GUESTBOOK_CREATED, GUESTBOOK_DELETED,
        /** The owner closed or opened the guestbook; the detail tells which. */
        GUESTBOOK_CHANGED,
        /** Deleted by the operator. */
        FARM_DELETED,
        KEY_REJECTED, RATE_LIMITED
    }

    /** Promised on the site's privacy page. */
    static final Duration KEPT = Duration.ofDays(30);
    static final int MAX_REFUSALS_PER_HOUR = 1000;
    private static final int MAX_DETAIL = 200;
    /** The site downloads the mod right after making a farm. */
    private static final Duration SAME_VISIT = Duration.ofMinutes(1);

    private static final Logger log = LoggerFactory.getLogger(AccessLog.class);

    private final JdbcClient jdbc;
    private final Clock clock;
    /** Refused requests can come in floods: one per visitor, kind and 10 minutes, and not too many in all. */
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

    /** The download that comes with making a farm completes that record; later ones get their own. */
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

    /** A request that was turned away. */
    void refused(Kind kind, HttpServletRequest request) {
        if (refusalsPerVisitor.tryAcquire(kind + " " + ClientAddress.of(request)) && refusals.tryAcquire("all")) {
            record(kind, null, request, request.getMethod() + " " + request.getRequestURI());
        }
    }

    /** Mods sync every few seconds, so only a change of address is recorded. */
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
            // The address a farm still syncs from may be among them: it is recorded anew.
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
