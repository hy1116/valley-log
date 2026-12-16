package com.valleylog.mod;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.valleylog.SecretTokens;
import com.valleylog.mod.ModErrorController.ModError;

/** Keeps the errors mods report, for the operator. The same error is stored once per farm and mod version, and counted. */
@Service
public class ModErrors {

    static final Duration KEPT = Duration.ofDays(90);
    /** The newest ones stay, so one farm cannot fill the table. */
    static final int MAX_PER_FARM = 50;

    /** The folder named after the PC's user, whose name may hold spaces. */
    private static final Pattern USER_FOLDER = Pattern.compile("([\\\\/](?:users|home)[\\\\/]+)[^\\\\/\\r\\n]+", Pattern.CASE_INSENSITIVE);
    private static final Pattern FARM_KEY = Pattern.compile("vl_[A-Za-z0-9_-]+");

    private final JdbcClient jdbc;
    private final Clock clock;

    ModErrors(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Transactional
    public void record(UUID farmId, ModError error) {
        String type = clean(error.type(), 200);
        String message = clean(error.message(), 1000);
        String stack = clean(error.stack(), 8000);
        // Messages can differ each time (ids, numbers), so they tell errors apart only where there is no stack.
        String fingerprint = SecretTokens.hash(type + "\n" + (stack == null ? message : stack));
        OffsetDateTime now = clock.instant().atOffset(ZoneOffset.UTC);
        jdbc.sql("""
                INSERT INTO mod_errors AS e (fingerprint, farm_id, mod_version, type, message, stack, smapi_version, game_version, os,
                                             reports, first_at, last_at)
                VALUES (:fingerprint, :farm, :mod, :type, :message, :stack, :smapi, :game, :os, 1, :now, :now)
                ON CONFLICT (fingerprint, farm_id, mod_version) DO UPDATE SET
                    reports = e.reports + 1, last_at = excluded.last_at, message = excluded.message,
                    smapi_version = excluded.smapi_version, game_version = excluded.game_version, os = excluded.os""")
                .param("fingerprint", fingerprint).param("farm", farmId).param("mod", clean(error.modVersion(), 32))
                .param("type", type)
                .param("message", message, java.sql.Types.VARCHAR).param("stack", stack, java.sql.Types.VARCHAR)
                .param("smapi", clean(error.smapiVersion(), 32), java.sql.Types.VARCHAR)
                .param("game", clean(error.gameVersion(), 32), java.sql.Types.VARCHAR)
                .param("os", clean(error.os(), 100), java.sql.Types.VARCHAR)
                .param("now", now).update();
        jdbc.sql("""
                DELETE FROM mod_errors WHERE farm_id = :farm AND (fingerprint, mod_version) IN (
                    SELECT fingerprint, mod_version FROM mod_errors WHERE farm_id = :farm
                    ORDER BY last_at DESC, fingerprint, mod_version OFFSET :max)""")
                .param("farm", farmId).param("max", MAX_PER_FARM).update();
    }

    /** The mod takes these out itself; this is in case it missed some. Null if nothing is left. */
    private static String clean(String text, int max) {
        if (text == null) {
            return null;
        }
        String cleaned = text.replace("\0", "");
        cleaned = USER_FOLDER.matcher(cleaned).replaceAll("$1…");
        cleaned = FARM_KEY.matcher(cleaned).replaceAll("vl_…").strip();
        return cleaned.isEmpty() ? null : cleaned.length() <= max ? cleaned : cleaned.substring(0, max);
    }

    @Scheduled(initialDelay = 1, fixedDelay = 6 * 60, timeUnit = TimeUnit.MINUTES)
    void deleteOld() {
        jdbc.sql("DELETE FROM mod_errors WHERE last_at < ?").param(clock.instant().minus(KEPT).atOffset(ZoneOffset.UTC)).update();
    }
}
