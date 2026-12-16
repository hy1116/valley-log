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
 * Each farm's guestbook. There are no accounts: writers keep a secret to delete their entry, and the owner's browser
 * keeps one, given out for the farm's key, that only allows managing the guestbook.
 */
@Service
public class GuestbookService {

    /** Entries shown, newest first. */
    static final int PAGE_SIZE = 200;
    /** Browsers that can manage one farm's guestbook; the oldest loses it first. */
    static final int MAX_OWNERS = 20;

    private final JdbcClient jdbc;
    private final CommentRateLimiter rateLimiter;
    private final Clock clock;

    GuestbookService(JdbcClient jdbc, CommentRateLimiter rateLimiter, Clock clock) {
        this.jdbc = jdbc;
        this.rateLimiter = rateLimiter;
        this.clock = clock;
    }

    /** @param date the farm's in-game date when it was written */
    public record Entry(UUID id, String author, String body, GameDate date, Instant createdAt) {}

    /** @param closed no entries are taken; those there are stay */
    public record Guestbook(boolean closed, List<Entry> entries) {}

    /** @param deleteToken secret the writer keeps to delete the entry later; returned only here */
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

    /** Farms without data yet have no date to write down, and no dashboard to visit. */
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

    /** Either secret will do: the writer's or the owner's. */
    @Transactional
    public void delete(UUID farmId, UUID entryId, String deleteToken, String ownerToken) {
        String hash = jdbc.sql("SELECT delete_token_hash FROM guestbook_entries WHERE id = ? AND farm_id = ?")
                .params(entryId, farmId).query(String.class).optional().orElseThrow(GuestbookEntryNotFoundException::new);
        if (!SecretTokens.matches(deleteToken, hash)) {
            requireOwner(farmId, ownerToken);
        }
        deleteAsOperator(entryId);
    }

    /** For the operator, who needs no token. */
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

    /** Lets a browser manage the guestbook. The caller has checked the farm's key. */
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
