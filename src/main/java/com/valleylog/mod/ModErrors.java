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

/** 모드가 보낸 오류를 운영자를 위해 보관한다. 같은 오류는 농장과 모드 버전마다 하나로 저장하고 횟수를 센다. */
@Service
public class ModErrors {

    static final Duration KEPT = Duration.ofDays(90);
    /** 최신 것만 남겨서 농장 하나가 테이블을 채우지 못하게 한다. */
    static final int MAX_PER_FARM = 50;

    /** PC 사용자의 이름을 딴 폴더. 이름에 띄어쓰기가 있을 수 있다. */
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
        // 메시지는 매번 다를 수 있어서(id, 숫자), 스택이 없을 때만 오류를 구분하는 데 쓴다.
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

    /** 모드가 스스로 지우지만, 놓친 것이 있을 때를 대비한다. 남은 것이 없으면 null. */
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
