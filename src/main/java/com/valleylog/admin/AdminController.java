package com.valleylog.admin;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import jakarta.servlet.http.HttpServletRequest;

/** What the operator sees. Read only. Days are Korean ones. */
@RestController
@RequestMapping("/api/admin")
class AdminController {

    static final int PAGE_SIZE = 50;

    private final JdbcClient jdbc;

    AdminController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Runs before every handler here: whatever path led to it, the request must have passed the login. */
    @ModelAttribute
    void requireLogin(HttpServletRequest request) {
        if (!Boolean.TRUE.equals(request.getAttribute(AdminFilter.LOGGED_IN))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }

    /** @param linked farms that sent data at least once */
    record Totals(long farms, long linked, long syncedToday, long syncedThisWeek, long feedback, long comments, long guides) {}

    /** @param linked of the farms created that day, those that sent data since */
    record Day(LocalDate day, long created, long linked) {}

    record Summary(Totals totals, List<Day> days) {}

    record Page<T>(List<T> items, int page, int pageSize, long total) {}

    /** @param viaMod the last data came from the mod, not an uploaded save; null without data */
    record FarmRow(UUID id, String name, Instant createdAt, Instant lastReceivedAt, Boolean viaMod, String modVersion,
                   String gameVersion, String installId, Integer farmers) {}

    record FeedbackRow(UUID id, String category, String body, String email, String page, Instant createdAt) {}

    record AccessRow(long id, Instant at, String kind, UUID farmId, String client, String detail) {}

    @GetMapping("/summary")
    Summary summary() {
        Totals totals = jdbc.sql("""
                SELECT count(*) AS farms, count(snapshot_received_at) AS linked,
                       count(*) FILTER (WHERE snapshot_received_at >= date_trunc('day', now(), 'Asia/Seoul')) AS synced_today,
                       count(*) FILTER (WHERE snapshot_received_at >= now() - interval '7 days') AS synced_this_week,
                       (SELECT count(*) FROM feedback) AS feedback, (SELECT count(*) FROM comments) AS comments,
                       (SELECT count(*) FROM guides) AS guides
                FROM farms""").query(Totals.class).single();
        List<Day> days = jdbc.sql("""
                SELECT d::date AS day, count(f.id) AS created, count(f.snapshot_received_at) AS linked
                FROM generate_series((now() AT TIME ZONE 'Asia/Seoul')::date - 13, (now() AT TIME ZONE 'Asia/Seoul')::date, interval '1 day') d
                LEFT JOIN farms f ON (f.created_at AT TIME ZONE 'Asia/Seoul')::date = d::date
                GROUP BY d ORDER BY d""").query(Day.class).list();
        return new Summary(totals, days);
    }

    /** Those that synced last first, then those never linked, newest first. {@code linked} leaves only either kind. */
    @GetMapping("/farms")
    Page<FarmRow> farms(@RequestParam(required = false) Boolean linked, @RequestParam(defaultValue = "0") int page) {
        String where = linked == null ? "" : linked ? " WHERE snapshot_received_at IS NOT NULL" : " WHERE snapshot_received_at IS NULL";
        // Saves do not tell the time of day, the mod always does.
        List<FarmRow> rows = jdbc.sql("""
                SELECT id, coalesce(name, snapshot ->> 'farmName') AS name, created_at, snapshot_received_at AS last_received_at,
                       CASE WHEN snapshot IS NOT NULL THEN snapshot ->> 'timeOfDay' IS NOT NULL OR snapshot ->> 'installId' IS NOT NULL END AS via_mod,
                       jsonb_path_query_first(snapshot, '$.mods[*] ? (@.id == "ValleyLog.Sync").version') #>> '{}' AS mod_version,
                       snapshot ->> 'gameVersion' AS game_version, snapshot ->> 'installId' AS install_id,
                       jsonb_array_length(snapshot -> 'farmers') AS farmers
                FROM farms""" + where + "\n" + """
                ORDER BY snapshot_received_at DESC NULLS LAST, created_at DESC LIMIT :limit OFFSET :offset""")
                .param("limit", PAGE_SIZE).param("offset", offset(page)).query(FarmRow.class).list();
        return new Page<>(rows, Math.max(0, page), PAGE_SIZE, jdbc.sql("SELECT count(*) FROM farms" + where).query(Long.class).single());
    }

    @GetMapping("/feedback")
    Page<FeedbackRow> feedback(@RequestParam(defaultValue = "0") int page) {
        List<FeedbackRow> rows = jdbc.sql("""
                SELECT id, category, body, contact AS email, page, created_at FROM feedback
                ORDER BY created_at DESC LIMIT :limit OFFSET :offset""")
                .param("limit", PAGE_SIZE).param("offset", offset(page)).query(FeedbackRow.class).list();
        return new Page<>(rows, Math.max(0, page), PAGE_SIZE, jdbc.sql("SELECT count(*) FROM feedback").query(Long.class).single());
    }

    @GetMapping("/access-log")
    Page<AccessRow> accessLog(@RequestParam(required = false) UUID farm, @RequestParam(defaultValue = "0") int page) {
        List<AccessRow> rows = jdbc.sql("""
                SELECT id, at, kind, farm_id, client, detail FROM access_log
                WHERE CAST(:farm AS uuid) IS NULL OR farm_id = :farm ORDER BY id DESC LIMIT :limit OFFSET :offset""")
                .param("farm", farm, java.sql.Types.OTHER).param("limit", PAGE_SIZE).param("offset", offset(page))
                .query(AccessRow.class).list();
        long total = jdbc.sql("SELECT count(*) FROM access_log WHERE CAST(:farm AS uuid) IS NULL OR farm_id = :farm")
                .param("farm", farm, java.sql.Types.OTHER).query(Long.class).single();
        return new Page<>(rows, Math.max(0, page), PAGE_SIZE, total);
    }

    private static long offset(int page) {
        return (long) Math.max(0, page) * PAGE_SIZE;
    }
}
