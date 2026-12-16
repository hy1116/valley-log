package com.valleylog;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 한 클라이언트({@link ClientAddress} 참고)가 일정 시간 안에 할 수 있는 횟수를 제한한다.
 * 메모리에 두므로 서버가 다시 시작하면 초기화되지만, 이 용도로는 괜찮다.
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

    /** 이 클라이언트의 행동을 기록한다. 한도를 넘었으면 기록하지 않고 false를 돌려준다. */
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
            // 맵이 끝없이 커지지 않도록 쉬고 있는 클라이언트를 잊는다.
            for (String key : recent.keySet()) {
                recent.computeIfPresent(key, (k, w) -> w.isEmpty() || !w.peekLast().isAfter(cutoff) ? null : w);
            }
        }
        return allowed[0];
    }
}
