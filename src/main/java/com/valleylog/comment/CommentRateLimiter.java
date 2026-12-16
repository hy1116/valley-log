package com.valleylog.comment;

import java.time.Clock;
import java.time.Duration;

import org.springframework.stereotype.Component;

import com.valleylog.RateLimiter;

/**
 * Limits how many comments, guides, guestbook entries and feedback messages one client can post, so anonymous posting cannot flood the pages.
 */
@Component
public class CommentRateLimiter extends RateLimiter {

    static final int MAX_PER_WINDOW = 5;
    static final Duration WINDOW = Duration.ofMinutes(1);

    CommentRateLimiter(Clock clock) {
        super(clock, MAX_PER_WINDOW, WINDOW);
    }
}
