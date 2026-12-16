package com.valleylog.feedback;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.valleylog.ClientAddress;
import com.valleylog.SecretTokens;
import com.valleylog.comment.CommentRateLimitedException;
import com.valleylog.comment.CommentRateLimiter;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * 누구에게서나 피드백을 받는다. 보낸 브라우저만 그때 받은 비밀값으로 자기 피드백과 운영자의 답변을 읽을 수 있고,
 * 연락처는 돌려주지 않는다. 운영자는 운영자 사이트나 {@code scripts/feedback.sh}로 읽는다.
 */
@RestController
@RequestMapping("/api/feedback")
public class FeedbackController {

    private final FeedbackRepository feedback;
    private final CommentRateLimiter rateLimiter;
    private final Clock clock;

    public FeedbackController(FeedbackRepository feedback, CommentRateLimiter rateLimiter, Clock clock) {
        this.feedback = feedback;
        this.rateLimiter = rateLimiter;
        this.clock = clock;
    }

    /** @param contact 답장을 원할 때 적는 이메일 주소. 한동안만 보관한다({@link FeedbackRetention}) */
    public record NewFeedback(
            @NotNull @Pattern(regexp = "bug|idea|other") String category,
            @NotBlank @Size(max = 5000) String body,
            @Size(max = 100) @Pattern(regexp = "\\s*|\\s*[^\\s@]+@[^\\s@]+\\.[^\\s@]+\\s*") String contact,
            @Size(max = 200) String page) {}

    /** @param token 답변을 읽을 때 필요한 비밀값. 여기서만 돌려준다 */
    public record Sent(UUID id, String token) {}

    public record Tokens(@NotNull @Size(max = 50) List<@NotNull @Size(max = 100) String> tokens) {}

    /** @param reply 답변이 아직 없으면 null */
    public record MyFeedback(UUID id, String body, Instant createdAt, String reply, Instant repliedAt) {}

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Sent send(@Valid @RequestBody NewFeedback message, HttpServletRequest request) {
        if (!rateLimiter.tryAcquire(ClientAddress.of(request))) {
            throw new CommentRateLimitedException();
        }
        var sent = new Sent(UUID.randomUUID(), SecretTokens.newToken());
        feedback.save(new Feedback(sent.id(), message.category(), message.body().strip(),
                blankToNull(message.contact()), blankToNull(message.page()), clock.instant(),
                SecretTokens.hash(sent.token())));
        return sent;
    }

    /** 비밀값의 주인이 보낸 피드백과 답변, 최신순. 비밀값이 주소에 남지 않게 본문으로 받는다. */
    @PostMapping("/mine")
    public List<MyFeedback> mine(@Valid @RequestBody Tokens mine) {
        return feedback.findByReplyTokenHashInOrderByCreatedAtDesc(mine.tokens().stream().map(SecretTokens::hash).toList()).stream()
                .map(f -> new MyFeedback(f.getId(), f.getBody(), f.getCreatedAt(), f.getReply(), f.getRepliedAt())).toList();
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }
}
