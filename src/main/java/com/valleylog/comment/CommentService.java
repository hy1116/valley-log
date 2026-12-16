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
import com.valleylog.farm.FarmOwners;
import com.valleylog.farm.FarmRepository;
import com.valleylog.farm.FarmWithoutDataException;
import com.valleylog.guide.GuideRepository;

@Service
public class CommentService {

    /** 항목마다 보여 주는 댓글 수, 최신순. */
    static final int PAGE_SIZE = 200;

    /** 댓글이 있는 상세 페이지를 가진 카탈로그. */
    static final Set<String> ITEM_TYPES = Set.of("fish", "museum", "cooking", "villagers", "shipping", "crafting", "bundleItems");

    /** 공략 댓글은 이 종류와 공략 id를 쓴다. */
    public static final String GUIDES = "guides";

    private final CommentRepository comments;
    private final GameCatalog catalog;
    private final CommentRateLimiter rateLimiter;
    private final Clock clock;
    private final GuideRepository guides;
    private final FarmOwners owners;
    private final FarmRepository farms;

    public CommentService(CommentRepository comments, GameCatalog catalog, CommentRateLimiter rateLimiter, Clock clock,
                          GuideRepository guides, FarmOwners owners, FarmRepository farms) {
        this.comments = comments;
        this.catalog = catalog;
        this.guides = guides;
        this.owners = owners;
        this.farms = farms;
        this.rateLimiter = rateLimiter;
        this.clock = clock;
    }

    public record CommentView(UUID id, String author, String body, Instant createdAt) {
        static CommentView of(Comment c) {
            return new CommentView(c.getId(), c.getAuthor(), c.getBody(), c.getCreatedAt());
        }
    }

    /** @param deleteToken 글쓴이가 나중에 댓글을 지우려고 보관하는 비밀값. 여기서만 돌려준다 */
    public record CreatedComment(CommentView comment, String deleteToken) {}

    @Transactional(readOnly = true)
    public List<CommentView> list(String itemType, String itemId) {
        requireItem(itemType, itemId);
        return comments.findByItemTypeAndItemIdOrderByCreatedAtDesc(itemType, itemId, Limit.of(PAGE_SIZE))
                .stream().map(CommentView::of).toList();
    }

    /** 농장 주인만 쓸 수 있다. 이름은 브라우저가 보내지 않고 농장에서 가져와서 다른 농장인 척할 수 없다. */
    @Transactional
    public CreatedComment create(String itemType, String itemId, UUID farmId, String ownerToken, String body, String client) {
        requireItem(itemType, itemId);
        owners.require(farmId, ownerToken);
        String author = farms.findNameIfPlayed(farmId).orElseThrow(FarmWithoutDataException::new);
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

    /** 토큰이 필요 없는 운영자용. */
    @Transactional
    public void deleteAsOperator(UUID id) {
        comments.delete(comments.findById(id).orElseThrow(CommentNotFoundException::new));
    }

    /** 사이트에 보이는 항목에만 댓글을 달 수 있어서, 아무 키로나 테이블을 채울 수 없다. */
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
