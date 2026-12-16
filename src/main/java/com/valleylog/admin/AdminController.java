package com.valleylog.admin;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.valleylog.AccessLog;
import com.valleylog.ApiTraffic;
import com.valleylog.catalog.GameCatalog;
import com.valleylog.comment.CommentService;
import com.valleylog.farm.FarmService;
import com.valleylog.guestbook.GuestbookService;
import com.valleylog.guide.GuideService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import tools.jackson.databind.JsonNode;

/** 운영자가 보고 할 수 있는 것. 날짜는 한국 기준이다. 여기서 지운 것은 되돌릴 수 없다. */
@RestController
@RequestMapping("/api/admin")
class AdminController {

    static final int PAGE_SIZE = 50;

    /** 접속 기록에서 운영자가 한 일을 방문자의 것과 구분한다. */
    private static final String BY_OPERATOR = "관리자";

    private final JdbcClient jdbc;
    private final FarmService farms;
    private final CommentService comments;
    private final GuideService guides;
    private final GuestbookService guestbook;
    private final GameCatalog catalog;
    private final AccessLog accessLog;
    private final ApiTraffic traffic;
    private final Clock clock;

    AdminController(JdbcClient jdbc, FarmService farms, CommentService comments, GuideService guides,
                    GuestbookService guestbook, GameCatalog catalog, AccessLog accessLog, ApiTraffic traffic, Clock clock) {
        this.jdbc = jdbc;
        this.farms = farms;
        this.comments = comments;
        this.guides = guides;
        this.guestbook = guestbook;
        this.catalog = catalog;
        this.accessLog = accessLog;
        this.traffic = traffic;
        this.clock = clock;
    }

    /** 여기의 모든 핸들러보다 먼저 실행된다. 어떤 경로로 왔든 로그인을 통과한 요청이어야 한다. */
    @ModelAttribute
    void requireLogin(HttpServletRequest request) {
        if (!Boolean.TRUE.equals(request.getAttribute(AdminFilter.LOGGED_IN))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }

    /** @param linked 데이터를 한 번이라도 보낸 농장 */
    record Totals(long farms, long linked, long syncedToday, long syncedThisWeek, long feedback, long comments, long guides) {}

    /**
     * @param linked 그날 만든 농장 중 그 뒤에 데이터를 보낸 농장
     * @param synced 그날 동기화한 농장
     */
    record Day(LocalDate day, long created, long linked, long synced) {}

    record Summary(Totals totals, List<Day> days) {}

    record Page<T>(List<T> items, int page, int pageSize, long total) {}

    /** @param viaMod 마지막 데이터를 업로드한 세이브가 아니라 모드가 보냈는지. 데이터가 없으면 null */
    record FarmRow(UUID id, String name, Instant createdAt, Instant lastReceivedAt, Boolean viaMod, String modVersion,
                   String gameVersion, String installId, Integer farmers) {}

    /** @param readable 보낸 브라우저가 사이트에서 답변을 볼 수 있는지. 답변 기능이 생기기 전의 피드백은 볼 수 없다 */
    record FeedbackRow(UUID id, String category, String body, String email, String page, Instant createdAt, String reply,
                       Instant repliedAt, boolean readable) {}

    record AccessRow(long id, Instant at, String kind, UUID farmId, String client, String detail) {}

    @GetMapping("/summary")
    Summary summary() {
        Totals totals = jdbc.sql("""
                SELECT count(*) AS farms, count(snapshot_received_at) AS linked,
                       count(*) FILTER (WHERE snapshot_received_at >= date_trunc('day', now(), 'Asia/Seoul')) AS synced_today,
                       count(*) FILTER (WHERE snapshot_received_at >= now() - interval '7 days') AS synced_this_week,
                       (SELECT count(*) FROM feedback) AS feedback, (SELECT count(*) FROM comments WHERE NOT deleted) AS comments,
                       (SELECT count(*) FROM guides) AS guides
                FROM farms""").query(Totals.class).single();
        // 동기화한 날은 게임 속 하루마다 남는 기록의 시각으로 알아낸다. 같은 게임 날짜를 나중에 다시 플레이하면 그 기록은
        // 나중 날짜로 옮겨 가므로, 지난날은 실제보다 조금 적을 수 있다.
        List<Day> days = jdbc.sql("""
                WITH synced AS (
                    SELECT (at AT TIME ZONE 'Asia/Seoul')::date AS day, count(DISTINCT farm_id) AS farms
                    FROM (SELECT farm_id, captured_at AS at FROM farm_days
                          UNION ALL SELECT id, snapshot_received_at FROM farms) s
                    WHERE at >= now() - interval '15 days' GROUP BY 1)
                SELECT d::date AS day, count(f.id) AS created, count(f.snapshot_received_at) AS linked,
                       coalesce(max(s.farms), 0) AS synced
                FROM generate_series((now() AT TIME ZONE 'Asia/Seoul')::date - 13, (now() AT TIME ZONE 'Asia/Seoul')::date, interval '1 day') d
                LEFT JOIN farms f ON (f.created_at AT TIME ZONE 'Asia/Seoul')::date = d::date
                LEFT JOIN synced s ON s.day = d::date
                GROUP BY d ORDER BY d""").query(Day.class).list();
        return new Summary(totals, days);
    }

    /** 최근에 동기화한 순서로, 그다음은 연동된 적 없는 농장을 최신순으로 놓는다. {@code linked}는 둘 중 하나만 남긴다. */
    @GetMapping("/farms")
    Page<FarmRow> farms(@RequestParam(required = false) Boolean linked, @RequestParam(defaultValue = "0") int page) {
        String where = linked == null ? "" : linked ? " WHERE snapshot_received_at IS NOT NULL" : " WHERE snapshot_received_at IS NULL";
        // 세이브에는 시각이 없고, 모드는 늘 시각을 보낸다.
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
                SELECT id, category, body, contact AS email, page, created_at, reply, replied_at,
                       reply_token_hash IS NOT NULL AS readable
                FROM feedback
                ORDER BY created_at DESC LIMIT :limit OFFSET :offset""")
                .param("limit", PAGE_SIZE).param("offset", offset(page)).query(FeedbackRow.class).list();
        return new Page<>(rows, Math.max(0, page), PAGE_SIZE, jdbc.sql("SELECT count(*) FROM feedback").query(Long.class).single());
    }

    record Reply(@NotBlank @Size(max = 5000) String reply) {}

    /** 답변을 쓰거나 고친다. 고치면 보낸 사람에게 다시 새 답변으로 보인다. */
    @PutMapping("/feedback/{id}/reply")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void reply(@PathVariable UUID id, @Valid @RequestBody Reply reply) {
        if (jdbc.sql("UPDATE feedback SET reply = ?, replied_at = ? WHERE id = ?")
                .params(reply.reply().strip(), clock.instant().atOffset(ZoneOffset.UTC), id).update() == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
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

    /** 모든 농장에서 난 같은 오류. 버전과 운영체제는 쉼표로 나열한다. @param message 가장 최근 메시지 */
    record ModErrorRow(String fingerprint, String type, String message, String stack, long reports, long farms, String modVersions,
                       String smapiVersions, String gameVersions, String systems, Instant firstAt, Instant lastAt) {}

    @GetMapping("/mod-errors")
    Page<ModErrorRow> modErrors(@RequestParam(defaultValue = "0") int page) {
        List<ModErrorRow> rows = jdbc.sql("""
                SELECT fingerprint, min(type) AS type, (array_agg(message ORDER BY last_at DESC))[1] AS message, min(stack) AS stack,
                       sum(reports) AS reports, count(DISTINCT farm_id) AS farms,
                       string_agg(DISTINCT mod_version, ', ') AS mod_versions, string_agg(DISTINCT smapi_version, ', ') AS smapi_versions,
                       string_agg(DISTINCT game_version, ', ') AS game_versions, string_agg(DISTINCT os, ', ') AS systems,
                       min(first_at) AS first_at, max(last_at) AS last_at
                FROM mod_errors GROUP BY fingerprint ORDER BY max(last_at) DESC, fingerprint LIMIT :limit OFFSET :offset""")
                .param("limit", PAGE_SIZE).param("offset", offset(page)).query(ModErrorRow.class).list();
        return new Page<>(rows, Math.max(0, page), PAGE_SIZE,
                jdbc.sql("SELECT count(DISTINCT fingerprint) FROM mod_errors").query(Long.class).single());
    }

    /** 해결한 오류를 지운다. 다시 나면 다시 목록에 오른다. */
    @DeleteMapping("/mod-errors/{fingerprint}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteModError(@PathVariable String fingerprint) {
        if (jdbc.sql("DELETE FROM mod_errors WHERE fingerprint = ?").param(fingerprint).update() == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }

    record LinkedFarm(UUID id, String name) {}

    /** @param now 다음에 물을 때 기준이 되는 시점 */
    record Links(Instant now, List<LinkedFarm> farms) {}

    /** 주어진 시점 이후에 게임이 처음 연결된 농장. 시점이 없으면 비어 있다. */
    @GetMapping("/links")
    Links links(@RequestParam(required = false) Instant after) {
        Instant now = clock.instant();
        return new Links(now, after == null ? List.of() : jdbc.sql("""
                SELECT id, coalesce(name, snapshot ->> 'farmName') AS name FROM farms
                WHERE linked_at > ? ORDER BY linked_at LIMIT 50""")
                .param(after.atOffset(ZoneOffset.UTC)).query(LinkedFarm.class).list());
    }

    /** @param at 그 시간이나 한국 날짜의 시작 */
    record TrafficPoint(Instant at, long requests, long errors) {}

    /** 시간은 밀리초 단위다. @param errors 서버의 실패(5xx). clientErrors는 거절한 요청(4xx) */
    record TrafficRoute(String method, String route, long requests, long clientErrors, long errors, double average, double slowest) {}

    record Traffic(List<TrafficPoint> points, List<TrafficRoute> routes) {}

    /**
     * 최근 24시간의 시간별, 또는 최근 14일의 날짜별 API 요청. 모드가 몇 초마다 동기화해서 나머지가 묻히므로
     * 동기화는 따로 보여 준다.
     */
    @GetMapping("/traffic")
    Traffic traffic(@RequestParam(defaultValue = "false") boolean sync, @RequestParam(defaultValue = "false") boolean days) {
        traffic.flush();
        String unit = days ? "day" : "hour";
        String step = days ? "interval '1 day'" : "interval '1 hour'";
        String chosen = "(method = 'PUT' AND route = '/api/ingest/snapshot') = :sync";
        String end = "date_trunc('" + unit + "', now(), 'Asia/Seoul')";
        String start = end + " - " + (days ? 13 : 23) + " * " + step;
        List<TrafficPoint> points = jdbc.sql("SELECT p.at, coalesce(sum(t.requests), 0) AS requests, coalesce(sum(t.server_errors), 0) AS errors"
                + " FROM generate_series(" + start + ", " + end + ", " + step + ") AS p(at)"
                + " LEFT JOIN api_traffic t ON t.hour >= p.at AND t.hour < p.at + " + step + " AND " + chosen
                + " GROUP BY p.at ORDER BY p.at").param("sync", sync).query(TrafficPoint.class).list();
        List<TrafficRoute> routes = jdbc.sql("""
                SELECT method, route, sum(requests) AS requests, sum(client_errors) AS client_errors, sum(server_errors) AS errors,
                       sum(total_micros) / sum(requests) / 1000.0 AS average, max(max_micros) / 1000.0 AS slowest
                FROM api_traffic WHERE hour >= """ + " " + start + " AND " + chosen
                + " GROUP BY method, route ORDER BY requests DESC, route, method").param("sync", sync).query(TrafficRoute.class).list();
        return new Traffic(points, routes);
    }

    record CommentRow(UUID id, String itemType, String itemId, String itemName, String author, String body, Instant createdAt,
                      boolean reply) {}

    record GuideRow(UUID id, String title, String author, String body, Instant createdAt, long comments) {}

    @GetMapping("/comments")
    Page<CommentRow> comments(@RequestParam(defaultValue = "0") int page) {
        List<CommentRow> rows = jdbc.sql("""
                SELECT c.id, c.item_type, c.item_id, g.title AS item_name, c.author, c.body, c.created_at,
                       c.parent_id IS NOT NULL AS reply
                FROM comments c LEFT JOIN guides g ON c.item_type = 'guides' AND g.id::text = c.item_id
                WHERE NOT c.deleted
                ORDER BY c.created_at DESC LIMIT :limit OFFSET :offset""")
                .param("limit", PAGE_SIZE).param("offset", offset(page)).query(CommentRow.class).list().stream()
                .map(c -> c.itemName() != null ? c : new CommentRow(c.id(), c.itemType(), c.itemId(), catalogName(c.itemType(), c.itemId()),
                        c.author(), c.body(), c.createdAt(), c.reply()))
                .toList();
        return new Page<>(rows, Math.max(0, page), PAGE_SIZE, jdbc.sql("SELECT count(*) FROM comments WHERE NOT deleted").query(Long.class).single());
    }

    private String catalogName(String type, String id) {
        JsonNode entry = catalog.details().getOrDefault(type, Map.of()).get(id);
        return entry == null ? null : entry.path("nameKo").asString(null);
    }

    @GetMapping("/guides")
    Page<GuideRow> guides(@RequestParam(defaultValue = "0") int page) {
        List<GuideRow> rows = jdbc.sql("""
                SELECT g.id, g.title, g.author, left(g.body, 300) AS body, g.created_at,
                       (SELECT count(*) FROM comments c WHERE c.item_type = 'guides' AND c.item_id = g.id::text AND NOT c.deleted) AS comments
                FROM guides g ORDER BY g.created_at DESC LIMIT :limit OFFSET :offset""")
                .param("limit", PAGE_SIZE).param("offset", offset(page)).query(GuideRow.class).list();
        return new Page<>(rows, Math.max(0, page), PAGE_SIZE, jdbc.sql("SELECT count(*) FROM guides").query(Long.class).single());
    }

    record GuestbookRow(UUID id, UUID farmId, String farmName, String author, String body, Instant createdAt) {}

    @GetMapping("/guestbook")
    Page<GuestbookRow> guestbook(@RequestParam(defaultValue = "0") int page) {
        List<GuestbookRow> rows = jdbc.sql("""
                SELECT e.id, e.farm_id, coalesce(f.name, f.snapshot ->> 'farmName') AS farm_name, e.author, e.body, e.created_at
                FROM guestbook_entries e JOIN farms f ON f.id = e.farm_id
                ORDER BY e.created_at DESC LIMIT :limit OFFSET :offset""")
                .param("limit", PAGE_SIZE).param("offset", offset(page)).query(GuestbookRow.class).list();
        return new Page<>(rows, Math.max(0, page), PAGE_SIZE,
                jdbc.sql("SELECT count(*) FROM guestbook_entries").query(Long.class).single());
    }

    @DeleteMapping("/guestbook/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteGuestbookEntry(@PathVariable UUID id, HttpServletRequest request) {
        guestbook.deleteAsOperator(id);
        accessLog.record(AccessLog.Kind.GUESTBOOK_DELETED, null, request, BY_OPERATOR + " " + id);
    }

    @DeleteMapping("/farms/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteFarm(@PathVariable UUID id, HttpServletRequest request) {
        farms.delete(id);
        accessLog.record(AccessLog.Kind.FARM_DELETED, id, request, BY_OPERATOR);
    }

    record NewKey(String ingestToken) {}

    /** 새 열쇠는 이 응답에만 나온다. */
    @PostMapping("/farms/{id}/key")
    NewKey resetKey(@PathVariable UUID id, HttpServletRequest request) {
        String token = farms.resetToken(id);
        accessLog.record(AccessLog.Kind.KEY_REPLACED, id, request, BY_OPERATOR);
        return new NewKey(token);
    }

    @DeleteMapping("/comments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteComment(@PathVariable UUID id, HttpServletRequest request) {
        comments.deleteAsOperator(id);
        accessLog.record(AccessLog.Kind.COMMENT_DELETED, null, request, BY_OPERATOR + " " + id);
    }

    @DeleteMapping("/guides/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteGuide(@PathVariable UUID id, HttpServletRequest request) {
        guides.deleteAsOperator(id);
        accessLog.record(AccessLog.Kind.GUIDE_DELETED, null, request, BY_OPERATOR + " " + id);
    }

    private static long offset(int page) {
        return (long) Math.max(0, page) * PAGE_SIZE;
    }
}
