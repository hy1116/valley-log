package com.valleylog.comment;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.valleylog.catalog.GameCatalog;

@Service
public class CommentService {

    /** Comments shown per entry, newest first. */
    static final int PAGE_SIZE = 200;

    /** Catalogs whose entries have a detail page with comments. */
    static final Set<String> ITEM_TYPES = Set.of("fish", "museum", "cooking", "villagers", "shipping", "crafting");

    private static final SecureRandom RANDOM = new SecureRandom();

    private final CommentRepository comments;
    private final GameCatalog catalog;
    private final CommentRateLimiter rateLimiter;
    private final Clock clock;

    public CommentService(CommentRepository comments, GameCatalog catalog, CommentRateLimiter rateLimiter, Clock clock) {
        this.comments = comments;
        this.catalog = catalog;
        this.rateLimiter = rateLimiter;
        this.clock = clock;
    }

    public record CommentView(UUID id, String author, String body, Instant createdAt) {
        static CommentView of(Comment c) {
            return new CommentView(c.getId(), c.getAuthor(), c.getBody(), c.getCreatedAt());
        }
    }

    /** @param deleteToken secret the writer keeps to delete the comment later; returned only here */
    public record CreatedComment(CommentView comment, String deleteToken) {}

    @Transactional(readOnly = true)
    public List<CommentView> list(String itemType, String itemId) {
        requireItem(itemType, itemId);
        return comments.findByItemTypeAndItemIdOrderByCreatedAtDesc(itemType, itemId, Limit.of(PAGE_SIZE))
                .stream().map(CommentView::of).toList();
    }

    @Transactional
    public CreatedComment create(String itemType, String itemId, String author, String body, String client) {
        requireItem(itemType, itemId);
        if (!rateLimiter.tryAcquire(client)) {
            throw new CommentRateLimitedException();
        }
        String token = newToken();
        var comment = new Comment(UUID.randomUUID(), itemType, itemId, author.strip(), body.strip(),
                clock.instant(), hash(token));
        comments.save(comment);
        return new CreatedComment(CommentView.of(comment), token);
    }

    @Transactional
    public void delete(UUID id, String deleteToken) {
        Comment comment = comments.findById(id).orElseThrow(CommentNotFoundException::new);
        if (deleteToken == null || !MessageDigest.isEqual(
                hash(deleteToken).getBytes(StandardCharsets.US_ASCII),
                comment.getDeleteTokenHash().getBytes(StandardCharsets.US_ASCII))) {
            throw new CommentForbiddenException();
        }
        comments.delete(comment);
    }

    /** Only entries the site shows can have comments, so the table cannot fill with arbitrary keys. */
    private void requireItem(String itemType, String itemId) {
        var details = ITEM_TYPES.contains(itemType) ? catalog.details().get(itemType) : null;
        if (details == null || !details.containsKey(itemId)) {
            throw new CommentNotFoundException();
        }
    }

    private static String newToken() {
        byte[] bytes = new byte[24];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
