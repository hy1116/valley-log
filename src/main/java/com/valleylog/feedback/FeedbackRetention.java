package com.valleylog.feedback;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.Period;
import java.time.ZoneOffset;
import java.util.concurrent.TimeUnit;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** 사이트의 개인정보 처리방침에서 약속한 대로 피드백에 남긴 이메일 주소를 지운다. 메시지는 남는다. */
@Component
class FeedbackRetention {

    static final Period EMAIL_KEPT = Period.ofMonths(6);

    private final JdbcClient jdbc;
    private final Clock clock;

    FeedbackRetention(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Scheduled(initialDelay = 1, fixedDelay = 6 * 60, timeUnit = TimeUnit.MINUTES)
    void forgetEmails() {
        jdbc.sql("UPDATE feedback SET contact = NULL WHERE contact IS NOT NULL AND created_at < ?")
                .param(OffsetDateTime.ofInstant(clock.instant(), ZoneOffset.UTC).minus(EMAIL_KEPT)).update();
    }
}
