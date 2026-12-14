package com.valleylog.comment;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.Test;

class CommentRateLimiterTest {

    private final AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-12-14T10:00:00Z"));
    private final CommentRateLimiter limiter = new CommentRateLimiter(new Clock() {
        @Override public ZoneOffset getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
        @Override public Instant instant() { return now.get(); }
    });

    @Test
    void allowsUpToTheLimitPerWindowPerClient() {
        for (int i = 0; i < CommentRateLimiter.MAX_PER_WINDOW; i++) {
            assertThat(limiter.tryAcquire("1.2.3.4")).isTrue();
        }
        assertThat(limiter.tryAcquire("1.2.3.4")).isFalse();
        assertThat(limiter.tryAcquire("5.6.7.8")).as("other clients are not affected").isTrue();
    }

    @Test
    void allowsAgainOnceTheWindowHasPassed() {
        for (int i = 0; i < CommentRateLimiter.MAX_PER_WINDOW; i++) {
            limiter.tryAcquire("1.2.3.4");
        }
        now.set(now.get().plus(CommentRateLimiter.WINDOW).plus(Duration.ofSeconds(1)));
        assertThat(limiter.tryAcquire("1.2.3.4")).isTrue();
    }
}
