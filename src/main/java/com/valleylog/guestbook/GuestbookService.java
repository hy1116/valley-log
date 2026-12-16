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
import com.valleylog.farm.FarmOwners;
import com.valleylog.farm.FarmSnapshot.GameDate;

/**
 * 농장마다 하나씩 있는 방명록. 계정이 없어서, 글쓴이는 자기 글을 지울 비밀값을 보관한다. 주인은
 * {@link FarmOwners}로 확인한다.
 */
@Service
public class GuestbookService {

    /** 보여 주는 글 수, 최신순. */
    static final int PAGE_SIZE = 200;

    private final JdbcClient jdbc;
    private final FarmOwners owners;
    private final CommentRateLimiter rateLimiter;
    private final Clock clock;

    GuestbookService(JdbcClient jdbc, FarmOwners owners, CommentRateLimiter rateLimiter, Clock clock) {
        this.jdbc = jdbc;
        this.owners = owners;
        this.rateLimiter = rateLimiter;
        this.clock = clock;
    }

    /**
     * @param author 글쓴이의 농장 이름. 예전 글은 닉네임이다
     * @param date 글을 쓸 때의 방문한 농장 속 날짜
     */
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
    public CreatedEntry write(UUID farmId, UUID writerId, String ownerToken, String body, String client) {
        FarmState farm = farm(farmId);
        if (farm.closed() || farm.year() == null) {
            throw new GuestbookClosedException();
        }
        String author = owners.writerName(writerId, ownerToken);
        if (!rateLimiter.tryAcquire(client)) {
            throw new CommentRateLimitedException();
        }
        String token = SecretTokens.newToken();
        var entry = new Entry(UUID.randomUUID(), author, body.strip(),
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
            owners.require(farmId, ownerToken);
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
        owners.require(farmId, ownerToken);
        jdbc.sql("UPDATE farms SET guestbook_closed = ? WHERE id = ?").params(closed, farmId).update();
    }

    private FarmState farm(UUID farmId) {
        return jdbc.sql("""
                SELECT guestbook_closed AS closed, (snapshot #>> '{date,year}')::int AS year,
                       snapshot #>> '{date,season}' AS season, (snapshot #>> '{date,day}')::int AS day
                FROM farms WHERE id = ?""")
                .param(farmId).query(FarmState.class).optional().orElseThrow(() -> new FarmNotFoundException(farmId));
    }
}
