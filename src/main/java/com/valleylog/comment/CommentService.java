package com.valleylog.comment;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.valleylog.SecretTokens;
import com.valleylog.catalog.GameCatalog;
import com.valleylog.farm.FarmOwners;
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

    public CommentService(CommentRepository comments, GameCatalog catalog, CommentRateLimiter rateLimiter, Clock clock,
                          GuideRepository guides, FarmOwners owners) {
        this.comments = comments;
        this.catalog = catalog;
        this.guides = guides;
        this.owners = owners;
        this.rateLimiter = rateLimiter;
        this.clock = clock;
    }

    /**
     * @param deleted 답글이 남아 있어서 자리만 남긴 댓글. 이름과 내용은 비어 있다
     * @param replies 오래된 순서. 답글이면 비어 있다
     */
    public record CommentView(UUID id, String author, String body, Instant createdAt, boolean deleted, List<CommentView> replies) {
        static CommentView of(Comment c, List<CommentView> replies) {
            return new CommentView(c.getId(), c.getAuthor(), c.getBody(), c.getCreatedAt(), c.isDeleted(), replies);
        }
    }

    /** @param deleteToken 글쓴이가 나중에 댓글을 지우려고 보관하는 비밀값. 여기서만 돌려준다 */
    public record CreatedComment(CommentView comment, String deleteToken) {}

    @Transactional(readOnly = true)
    public List<CommentView> list(String itemType, String itemId) {
        requireItem(itemType, itemId);
        List<Comment> found = comments.findByItemTypeAndItemIdAndParentIdIsNullOrderByCreatedAtDesc(itemType, itemId,
                Limit.of(PAGE_SIZE));
        Map<UUID, List<CommentView>> replies = comments.findByParentIdInOrderByCreatedAt(found.stream().map(Comment::getId).toList())
                .stream().collect(Collectors.groupingBy(Comment::getParentId,
                        Collectors.mapping(c -> CommentView.of(c, List.of()), Collectors.toList())));
        return found.stream().map(c -> CommentView.of(c, replies.getOrDefault(c.getId(), List.of()))).toList();
    }

    /** @param parentId 답글이면 같은 항목에 달린 원댓글, 아니면 null */
    @Transactional
    public CreatedComment create(String itemType, String itemId, UUID parentId, UUID farmId, String ownerToken, String body,
                                 String client) {
        requireItem(itemType, itemId);
        if (parentId != null) {
            Comment parent = comments.lock(parentId).orElseThrow(CommentNotFoundException::new);
            if (parent.isDeleted() || parent.getParentId() != null
                    || !parent.getItemType().equals(itemType) || !parent.getItemId().equals(itemId)) {
                throw new CommentNotFoundException();
            }
        }
        String author = owners.writerName(farmId, ownerToken);
        if (!rateLimiter.tryAcquire(client)) {
            throw new CommentRateLimitedException();
        }
        String token = SecretTokens.newToken();
        var comment = new Comment(UUID.randomUUID(), itemType, itemId, author, body.strip(),
                clock.instant(), SecretTokens.hash(token), parentId);
        comments.save(comment);
        return new CreatedComment(CommentView.of(comment, List.of()), token);
    }

    @Transactional
    public void delete(UUID id, String deleteToken) {
        Comment comment = existing(id);
        if (!SecretTokens.matches(deleteToken, comment.getDeleteTokenHash())) {
            throw new CommentForbiddenException();
        }
        remove(comment);
    }

    /** 토큰이 필요 없는 운영자용. */
    @Transactional
    public void deleteAsOperator(UUID id) {
        remove(existing(id));
    }

    private Comment existing(UUID id) {
        return comments.lock(id).filter(c -> !c.isDeleted()).orElseThrow(CommentNotFoundException::new);
    }

    /** 다른 사람의 답글은 함께 지우지 않는다. 자리만 남은 원댓글은 마지막 답글과 함께 사라진다. */
    private void remove(Comment comment) {
        if (comment.getParentId() == null) {
            if (comments.existsByParentId(comment.getId())) {
                comment.clear();
            } else {
                comments.delete(comment);
            }
            return;
        }
        Comment parent = comments.lock(comment.getParentId()).orElseThrow(CommentNotFoundException::new);
        comments.delete(comment);
        comments.flush();
        if (parent.isDeleted() && !comments.existsByParentId(parent.getId())) {
            comments.delete(parent);
        }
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
