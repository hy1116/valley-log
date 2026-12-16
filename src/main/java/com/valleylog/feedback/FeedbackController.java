package com.valleylog.feedback;

import java.time.Clock;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.valleylog.ClientAddress;
import com.valleylog.comment.CommentRateLimitedException;
import com.valleylog.comment.CommentRateLimiter;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * 누구에게서나 피드백을 받는다. 연락처가 들어 있을 수 있어서 쓰기만 되고, 여기서는 돌려주지 않는다.
 * 운영자는 {@code scripts/feedback.sh}로 읽는다.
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

    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void send(@Valid @RequestBody NewFeedback message, HttpServletRequest request) {
        if (!rateLimiter.tryAcquire(ClientAddress.of(request))) {
            throw new CommentRateLimitedException();
        }
        feedback.save(new Feedback(UUID.randomUUID(), message.category(), message.body().strip(),
                blankToNull(message.contact()), blankToNull(message.page()), clock.instant()));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }
}
