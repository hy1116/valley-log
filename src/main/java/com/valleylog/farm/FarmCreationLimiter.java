package com.valleylog.farm;

import java.time.Clock;
import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.valleylog.RateLimiter;

/** Limits how many farms one client can register per hour, so the table cannot be filled with empty farms. */
@Component
class FarmCreationLimiter extends RateLimiter {

    FarmCreationLimiter(Clock clock, @Value("${valleylog.limits.farms-per-hour}") int farmsPerHour) {
        super(clock, farmsPerHour, Duration.ofHours(1));
    }
}
