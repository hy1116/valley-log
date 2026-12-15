package com.valleylog;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Limits how often one client (see {@link ClientAddress}) can do something in a time window.
 * In memory: limits reset when the server restarts, which is fine for this purpose.
 */
public abstract class RateLimiter {

    private final Map<String, Deque<Instant>> recent = new ConcurrentHashMap<>();
    private final Clock clock;
    private final int maxPerWindow;
    private final Duration window;

    protected RateLimiter(Clock clock, int maxPerWindow, Duration window) {
        this.clock = clock;
        this.maxPerWindow = maxPerWindow;
        this.window = window;
    }

    /** Records an action by this client, or returns false (recording nothing) if it is over the limit. */
    public boolean tryAcquire(String client) {
        Instant now = clock.instant();
        Instant cutoff = now.minus(window);
        boolean[] allowed = {false};
        recent.compute(client, (key, times) -> {
            Deque<Instant> kept = times == null ? new ArrayDeque<>() : times;
            while (!kept.isEmpty() && !kept.peekFirst().isAfter(cutoff)) {
                kept.pollFirst();
            }
            if (kept.size() < maxPerWindow) {
                kept.addLast(now);
                allowed[0] = true;
            }
            return kept;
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
