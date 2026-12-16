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
 * Takes feedback from anyone. Write-only: it may hold contact details, so nothing here returns it.
 * The operator reads it with {@code scripts/feedback.sh}.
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

    /** @param contact email address for a reply, if one is wanted; kept for a while only ({@link FeedbackRetention}) */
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
