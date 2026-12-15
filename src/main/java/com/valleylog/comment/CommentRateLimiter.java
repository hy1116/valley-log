package com.valleylog.comment;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Component;

/**
 * Limits how many comments, guides and feedback messages one client (by IP address) can post in a time window, so anonymous
 * posting cannot flood the pages. In memory: limits reset when the server restarts, which is fine for this purpose.
 */
@Component
public class CommentRateLimiter {

    static final int MAX_PER_WINDOW = 5;
    static final Duration WINDOW = Duration.ofMinutes(1);

    private final Map<String, Deque<Instant>> recent = new ConcurrentHashMap<>();
    private final Clock clock;

    CommentRateLimiter(Clock clock) {
        this.clock = clock;
    }

    /** Records a post by this client, or returns false (recording nothing) if it is over the limit. */
    public boolean tryAcquire(String client) {
        Instant now = clock.instant();
        Instant cutoff = now.minus(WINDOW);
        boolean[] allowed = {false};
        recent.compute(client, (key, times) -> {
            Deque<Instant> window = times == null ? new ArrayDeque<>() : times;
            while (!window.isEmpty() && !window.peekFirst().isAfter(cutoff)) {
                window.pollFirst();
            }
            if (window.size() < MAX_PER_WINDOW) {
                window.addLast(now);
                allowed[0] = true;
            }
            return window;
        });
        if (recent.size() > 10_000) {
            // Forget idle clients so the map cannot grow without bound.
            for (String key : recent.keySet()) {
                recent.computeIfPresent(key, (k, w) -> w.isEmpty() || !w.peekLast().isAfter(cutoff) ? null : w);
            }
        }
        return allowed[0];
    }
}
