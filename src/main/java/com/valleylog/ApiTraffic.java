package com.valleylog;

import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerMapping;

import jakarta.annotation.PreDestroy;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Counts API requests by hour and route, for the operator. Counts are kept in memory and added to the database every
 * minute, so requests do not wait for it. The operator's own requests are left out.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 5)
public class ApiTraffic extends OncePerRequestFilter {

    /** Requests to no known API: their addresses are made up by whoever sends them, so they count together. */
    static final String UNKNOWN = "(unknown)";
    static final Duration KEPT = Duration.ofDays(90);
    private static final Set<String> METHODS = Set.of("GET", "HEAD", "POST", "PUT", "DELETE", "OPTIONS", "PATCH");

    private static final Logger log = LoggerFactory.getLogger(ApiTraffic.class);

    private record Key(Instant hour, String method, String route) {}

    private record Counts(long requests, long clientErrors, long serverErrors, long totalMicros, long maxMicros) {
        Counts plus(Counts o) {
            return new Counts(requests + o.requests, clientErrors + o.clientErrors, serverErrors + o.serverErrors,
                    totalMicros + o.totalMicros, Math.max(maxMicros, o.maxMicros));
        }
    }

    private final JdbcClient jdbc;
    private final Clock clock;
    private final Map<Key, Counts> pending = new ConcurrentHashMap<>();

    ApiTraffic(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return !path.startsWith("/api/") || path.startsWith("/api/admin/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        long start = System.nanoTime();
        boolean answered = false;
        try {
            chain.doFilter(request, response);
            answered = true;
        } finally {
            count(request, answered ? response.getStatus() : 500, (System.nanoTime() - start) / 1000);
        }
    }

    private void count(HttpServletRequest request, int status, long micros) {
        String method = METHODS.contains(request.getMethod()) ? request.getMethod() : "OTHER";
        Object pattern = request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
        String route = pattern != null && pattern.toString().startsWith("/api/") ? pattern.toString() : UNKNOWN;
        pending.merge(new Key(clock.instant().truncatedTo(ChronoUnit.HOURS), method, route),
                new Counts(1, status >= 400 && status < 500 ? 1 : 0, status >= 500 ? 1 : 0, micros, micros), Counts::plus);
    }

    /** Adds what was counted since the last time to the database. What cannot be written is tried again later. */
    @Scheduled(initialDelay = 1, fixedDelay = 1, timeUnit = TimeUnit.MINUTES)
    @PreDestroy
    public synchronized void flush() {
        for (Key key : List.copyOf(pending.keySet())) {
            Counts counts = pending.remove(key);
            try {
                add(key, counts);
            } catch (RuntimeException e) {
                pending.merge(key, counts, Counts::plus);
                log.warn("Could not store API traffic", e);
                return;
            }
        }
    }

    private void add(Key key, Counts counts) {
        jdbc.sql("""
                INSERT INTO api_traffic AS t (hour, method, route, requests, client_errors, server_errors, total_micros, max_micros)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (hour, method, route) DO UPDATE SET
                    requests = t.requests + excluded.requests, client_errors = t.client_errors + excluded.client_errors,
                    server_errors = t.server_errors + excluded.server_errors, total_micros = t.total_micros + excluded.total_micros,
                    max_micros = greatest(t.max_micros, excluded.max_micros)""")
                .params(key.hour().atOffset(ZoneOffset.UTC), key.method(), key.route(), counts.requests(), counts.clientErrors(),
                        counts.serverErrors(), counts.totalMicros(), counts.maxMicros())
                .update();
    }

    @Scheduled(initialDelay = 1, fixedDelay = 6 * 60, timeUnit = TimeUnit.MINUTES)
    void deleteOld() {
        jdbc.sql("DELETE FROM api_traffic WHERE hour < ?").param(clock.instant().minus(KEPT).atOffset(ZoneOffset.UTC)).update();
    }
}
