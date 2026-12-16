package com.valleylog.farm;

import java.time.Clock;
import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.valleylog.RateLimiter;

/** 한 클라이언트가 한 시간에 올릴 수 있는 세이브 파일 수를 제한한다. 파일이 크고 읽는 데 힘이 들기 때문이다. */
@Component
class SaveUploadLimiter extends RateLimiter {

    SaveUploadLimiter(Clock clock, @Value("${valleylog.limits.save-uploads-per-hour}") int uploadsPerHour) {
        super(clock, uploadsPerHour, Duration.ofHours(1));
    }
}
