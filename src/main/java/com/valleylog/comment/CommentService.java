package com.valleylog.comment;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.valleylog.SecretTokens;
import com.valleylog.catalog.GameCatalog;
import com.valleylog.guide.GuideRepository;

@Service
public class CommentService {

    /** Comments shown per entry, newest first. */
    static final int PAGE_SIZE = 200;

    /** Catalogs whose entries have a detail page with comments. */
    static final Set<String> ITEM_TYPES = Set.of("fish", "museum", "cooking", "villagers", "shipping", "crafting", "bundleItems");

    /** Comments on a guide use this type, with the guide's id. */
    public static final String GUIDES = "guides";

    private final CommentRepository comments;
    private final GameCatalog catalog;
    private final CommentRateLimiter rateLimiter;
    private final Clock clock;
    private final GuideRepository guides;

    public CommentService(CommentRepository comments, GameCatalog catalog, CommentRateLimiter rateLimiter, Clock clock,
                          GuideRepository guides) {
        this.comments = comments;
        this.catalog = catalog;
        this.guides = guides;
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
        String token = SecretTokens.newToken();
        var comment = new Comment(UUID.randomUUID(), itemType, itemId, author.strip(), body.strip(),
                clock.instant(), SecretTokens.hash(token));
        comments.save(comment);
        return new CreatedComment(CommentView.of(comment), token);
    }

    @Transactional
    public void delete(UUID id, String deleteToken) {
        Comment comment = comments.findById(id).orElseThrow(CommentNotFoundException::new);
        if (!SecretTokens.matches(deleteToken, comment.getDeleteTokenHash())) {
            throw new CommentForbiddenException();
        }
        comments.delete(comment);
    }

    /** For the operator, who needs no token. */
    @Transactional
    public void deleteAsOperator(UUID id) {
        comments.delete(comments.findById(id).orElseThrow(CommentNotFoundException::new));
    }

    /** Only entries the site shows can have comments, so the table cannot fill with arbitrary keys. */
    private void requireItem(String itemType, String itemId) {
        if (GUIDES.equals(itemType)) {
            if (!guides.existsById(parseUuid(itemId))) {
                throw new CommentNotFoundException();
            }
            return;
        }
        var details = ITEM_TYPES.contains(itemType) ? catalog.details().get(itemType) : null;
        if (details == null || !details.containsKey(itemId)) {
            throw new CommentNotFoundException();
        }
    }

    private static UUID parseUuid(String id) {
        try {
            return UUID.fromString(id);
        } catch (IllegalArgumentException e) {
            throw new CommentNotFoundException();
        }
    }
}
