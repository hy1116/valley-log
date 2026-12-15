package com.valleylog.farm;

import java.time.Clock;
import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.valleylog.RateLimiter;

/** Limits how many save files one client can upload per hour: they are large and take work to read. */
@Component
class SaveUploadLimiter extends RateLimiter {

    SaveUploadLimiter(Clock clock, @Value("${valleylog.limits.save-uploads-per-hour}") int uploadsPerHour) {
        super(clock, uploadsPerHour, Duration.ofHours(1));
    }
}
