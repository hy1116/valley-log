package com.valleylog.guide;

import java.time.Clock;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.valleylog.SecretTokens;
import com.valleylog.comment.CommentRateLimitedException;
import com.valleylog.comment.CommentRateLimiter;
import com.valleylog.comment.CommentRepository;
import com.valleylog.comment.CommentService;
import com.valleylog.farm.FarmOwners;

@Service
public class GuideService {

    static final int PAGE_SIZE = 20;

    /** 게시판 분류: 일반, 농사, 낚시, 광산과 전투, 꾸러미, 진저섬, 완벽 달성, 모드. */
    static final Set<String> CATEGORIES = Set.of("general", "farming", "fishing", "mining", "bundles", "island", "perfection", "mods");

    private final GuideRepository guides;
    private final CommentRepository comments;
    private final CommentRateLimiter rateLimiter;
    private final FarmOwners owners;
    private final Clock clock;

    public GuideService(GuideRepository guides, CommentRepository comments, CommentRateLimiter rateLimiter, Clock clock,
                        FarmOwners owners) {
        this.owners = owners;
        this.guides = guides;
        this.comments = comments;
        this.rateLimiter = rateLimiter;
        this.clock = clock;
    }

    public record GuideSummary(UUID id, String category, String title, String author, Instant createdAt, Instant updatedAt,
                               long comments) {}

    public record GuidePage(List<GuideSummary> items, int page, int pageSize, long total) {}

    public record GuideView(UUID id, String category, String title, String author, String body, Instant createdAt,
                            Instant updatedAt) {
        static GuideView of(Guide g) {
            return new GuideView(g.getId(), g.getCategory(), g.getTitle(), g.getAuthor(), g.getBody(), g.getCreatedAt(),
                    g.getUpdatedAt());
        }
    }

    /** @param editToken 글쓴이가 공략을 고치거나 지우려고 보관하는 비밀값. 여기서만 돌려준다 */
    public record CreatedGuide(GuideView guide, String editToken) {}

    @Transactional(readOnly = true)
    public GuidePage list(String category, String query, int page) {
        String cat = category == null || !CATEGORIES.contains(category) ? "" : category;
        String q = query == null ? "" : query.strip().toLowerCase(Locale.ROOT);
        String pattern = q.isEmpty() ? "" : "%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
        Page<Guide> result = guides.search(cat, pattern, PageRequest.of(Math.max(0, page), PAGE_SIZE));
        Map<String, Long> counts = new HashMap<>();
        List<String> ids = result.getContent().stream().map(g -> g.getId().toString()).toList();
        if (!ids.isEmpty()) {
            for (Object[] row : comments.countByItem(CommentService.GUIDES, ids)) {
                counts.put((String) row[0], (Long) row[1]);
            }
        }
        List<GuideSummary> items = result.getContent().stream()
                .map(g -> new GuideSummary(g.getId(), g.getCategory(), g.getTitle(), g.getAuthor(), g.getCreatedAt(),
                        g.getUpdatedAt(), counts.getOrDefault(g.getId().toString(), 0L)))
                .toList();
        return new GuidePage(items, result.getNumber(), PAGE_SIZE, result.getTotalElements());
    }

    @Transactional(readOnly = true)
    public GuideView get(UUID id) {
        return GuideView.of(guides.findById(id).orElseThrow(GuideNotFoundException::new));
    }

    @Transactional
    public CreatedGuide create(String category, String title, UUID farmId, String ownerToken, String body, String client) {
        requireCategory(category);
        String author = owners.writerName(farmId, ownerToken);
        if (!rateLimiter.tryAcquire(client)) {
            throw new CommentRateLimitedException();
        }
        String token = SecretTokens.newToken();
        var guide = new Guide(UUID.randomUUID(), category, title.strip(), author, body.strip(), clock.instant(),
                SecretTokens.hash(token));
        guides.save(guide);
        return new CreatedGuide(GuideView.of(guide), token);
    }

    @Transactional
    public GuideView update(UUID id, String editToken, String category, String title, String body) {
        requireCategory(category);
        Guide guide = owned(id, editToken);
        guide.update(category, title.strip(), body.strip(), clock.instant());
        return GuideView.of(guide);
    }

    /** 공략과 그 댓글을 지운다. */
    @Transactional
    public void delete(UUID id, String editToken) {
        deleteWithComments(owned(id, editToken));
    }

    /** 토큰이 필요 없는 운영자용. */
    @Transactional
    public void deleteAsOperator(UUID id) {
        deleteWithComments(guides.findById(id).orElseThrow(GuideNotFoundException::new));
    }

    private void deleteWithComments(Guide guide) {
        comments.deleteByItemTypeAndItemId(CommentService.GUIDES, guide.getId().toString());
        guides.delete(guide);
    }

    private Guide owned(UUID id, String editToken) {
        Guide guide = guides.findById(id).orElseThrow(GuideNotFoundException::new);
        if (!SecretTokens.matches(editToken, guide.getEditTokenHash())) {
            throw new GuideForbiddenException();
        }
        return guide;
    }

    private static void requireCategory(String category) {
        if (!CATEGORIES.contains(category)) {
            throw new InvalidGuideCategoryException(category);
        }
    }
}
