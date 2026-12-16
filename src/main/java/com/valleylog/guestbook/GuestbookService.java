package com.valleylog.guestbook;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.valleylog.SecretTokens;
import com.valleylog.comment.CommentRateLimitedException;
import com.valleylog.comment.CommentRateLimiter;
import com.valleylog.farm.FarmNotFoundException;
import com.valleylog.farm.FarmSnapshot.GameDate;

/**
 * 농장마다 하나씩 있는 방명록. 계정이 없어서, 글쓴이는 자기 글을 지울 비밀값을 보관한다. 주인의 브라우저는
 * 농장 열쇠를 확인하고 받은, 방명록만 관리할 수 있는 비밀값을 보관한다.
 */
@Service
public class GuestbookService {

    /** 보여 주는 글 수, 최신순. */
    static final int PAGE_SIZE = 200;
    /** 농장 하나의 방명록을 관리할 수 있는 브라우저 수. 넘으면 가장 오래된 것부터 권한을 잃는다. */
    static final int MAX_OWNERS = 20;

    private final JdbcClient jdbc;
    private final CommentRateLimiter rateLimiter;
    private final Clock clock;

    GuestbookService(JdbcClient jdbc, CommentRateLimiter rateLimiter, Clock clock) {
        this.jdbc = jdbc;
        this.rateLimiter = rateLimiter;
        this.clock = clock;
    }

    /** @param date 글을 쓸 때의 농장 속 날짜 */
    public record Entry(UUID id, String author, String body, GameDate date, Instant createdAt) {}

    /** @param closed 새 글을 받지 않는다. 이미 있는 글은 남는다 */
    public record Guestbook(boolean closed, List<Entry> entries) {}

    /** @param deleteToken 글쓴이가 나중에 글을 지우려고 보관하는 비밀값. 여기서만 돌려준다 */
    public record CreatedEntry(Entry entry, String deleteToken) {}

    private record FarmState(boolean closed, Integer year, String season, Integer day) {}

    @Transactional(readOnly = true)
    public Guestbook view(UUID farmId) {
        boolean closed = farm(farmId).closed();
        List<Entry> entries = jdbc.sql("""
                SELECT id, author, body, game_year, game_season, game_day, created_at FROM guestbook_entries
                WHERE farm_id = ? ORDER BY created_at DESC LIMIT ?""")
                .params(farmId, PAGE_SIZE)
                .query((rs, i) -> new Entry(rs.getObject("id", UUID.class), rs.getString("author"), rs.getString("body"),
                        new GameDate(rs.getInt("game_year"), rs.getString("game_season"), rs.getInt("game_day")),
                        rs.getTimestamp("created_at").toInstant()))
                .list();
        return new Guestbook(closed, entries);
    }

    /** 아직 데이터가 없는 농장은 적어 둘 날짜도, 구경할 대시보드도 없다. */
    @Transactional
    public CreatedEntry write(UUID farmId, String author, String body, String client) {
        FarmState farm = farm(farmId);
        if (farm.closed() || farm.year() == null) {
            throw new GuestbookClosedException();
        }
        if (!rateLimiter.tryAcquire(client)) {
            throw new CommentRateLimitedException();
        }
        String token = SecretTokens.newToken();
        var entry = new Entry(UUID.randomUUID(), author.strip(), body.strip(),
                new GameDate(farm.year(), farm.season(), farm.day()), clock.instant());
        jdbc.sql("""
                INSERT INTO guestbook_entries
                    (id, farm_id, author, body, game_year, game_season, game_day, created_at, delete_token_hash)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""")
                .params(entry.id(), farmId, entry.author(), entry.body(), farm.year(), farm.season(), farm.day(),
                        entry.createdAt().atOffset(ZoneOffset.UTC), SecretTokens.hash(token))
                .update();
        return new CreatedEntry(entry, token);
    }

    /** 글쓴이의 비밀값이나 주인의 비밀값 중 하나면 된다. */
    @Transactional
    public void delete(UUID farmId, UUID entryId, String deleteToken, String ownerToken) {
        String hash = jdbc.sql("SELECT delete_token_hash FROM guestbook_entries WHERE id = ? AND farm_id = ?")
                .params(entryId, farmId).query(String.class).optional().orElseThrow(GuestbookEntryNotFoundException::new);
        if (!SecretTokens.matches(deleteToken, hash)) {
            requireOwner(farmId, ownerToken);
        }
        deleteAsOperator(entryId);
    }

    /** 토큰이 필요 없는 운영자용. */
    @Transactional
    public void deleteAsOperator(UUID entryId) {
        if (jdbc.sql("DELETE FROM guestbook_entries WHERE id = ?").param(entryId).update() == 0) {
            throw new GuestbookEntryNotFoundException();
        }
    }

    @Transactional
    public void setClosed(UUID farmId, boolean closed, String ownerToken) {
        requireOwner(farmId, ownerToken);
        jdbc.sql("UPDATE farms SET guestbook_closed = ? WHERE id = ?").params(closed, farmId).update();
    }

    /** 브라우저가 방명록을 관리할 수 있게 한다. 농장 열쇠는 부르는 쪽에서 확인했다. */
    @Transactional
    public String addOwner(UUID farmId) {
        String token = SecretTokens.newToken();
        jdbc.sql("INSERT INTO guestbook_owners (token_hash, farm_id, created_at) VALUES (?, ?, ?)")
                .params(SecretTokens.hash(token), farmId, clock.instant().atOffset(ZoneOffset.UTC)).update();
        jdbc.sql("""
                DELETE FROM guestbook_owners WHERE token_hash IN (
                    SELECT token_hash FROM guestbook_owners WHERE farm_id = ? ORDER BY created_at DESC OFFSET ?)""")
                .params(farmId, MAX_OWNERS).update();
        return token;
    }

    private void requireOwner(UUID farmId, String token) {
        if (token == null || !jdbc.sql("SELECT EXISTS (SELECT 1 FROM guestbook_owners WHERE token_hash = ? AND farm_id = ?)")
                .params(SecretTokens.hash(token), farmId).query(Boolean.class).single()) {
            throw new GuestbookForbiddenException();
        }
    }

    private FarmState farm(UUID farmId) {
        return jdbc.sql("""
                SELECT guestbook_closed AS closed, (snapshot #>> '{date,year}')::int AS year,
                       snapshot #>> '{date,season}' AS season, (snapshot #>> '{date,day}')::int AS day
                FROM farms WHERE id = ?""")
                .param(farmId).query(FarmState.class).optional().orElseThrow(() -> new FarmNotFoundException(farmId));
    }
}
