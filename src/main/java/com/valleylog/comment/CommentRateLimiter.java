package com.valleylog.comment;

import java.time.Clock;
import java.time.Duration;

import org.springframework.stereotype.Component;

import com.valleylog.RateLimiter;

/**
 * 한 클라이언트가 올릴 수 있는 댓글, 공략, 방명록 글, 피드백 수를 제한해서, 익명 글로 페이지가 도배되지 않게 한다.
 */
@Component
public class CommentRateLimiter extends RateLimiter {

    static final int MAX_PER_WINDOW = 5;
    static final Duration WINDOW = Duration.ofMinutes(1);

    CommentRateLimiter(Clock clock) {
        super(clock, MAX_PER_WINDOW, WINDOW);
    }
}
