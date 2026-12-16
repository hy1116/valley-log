package com.valleylog.farm;

import java.time.Clock;
import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.valleylog.RateLimiter;

/** 한 클라이언트가 한 시간에 등록할 수 있는 농장 수를 제한해서, 빈 농장으로 테이블을 채우지 못하게 한다. */
@Component
class FarmCreationLimiter extends RateLimiter {

    FarmCreationLimiter(Clock clock, @Value("${valleylog.limits.farms-per-hour}") int farmsPerHour) {
        super(clock, farmsPerHour, Duration.ofHours(1));
    }
}
