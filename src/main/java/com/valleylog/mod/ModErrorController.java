package com.valleylog.mod;

import java.time.Clock;
import java.time.Duration;
import java.util.UUID;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.valleylog.RateLimiter;
import com.valleylog.farm.FarmRateLimitedException;
import com.valleylog.farm.IngestAuthInterceptor;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * 농장 열쇠로 인증해서 모드(1.9.0부터)의 오류를 받는다. 쓰기만 되고, 운영자는 운영자 사이트에서 본다.
 * 받는 것은 개인정보 처리방침에 적혀 있으니, 항목을 바꾸면 방침과 공지도 바꾼다.
 */
@RestController
@ConditionalOnProperty("valleylog.mod-errors.enabled")
class ModErrorController {

    static final int MAX_PER_HOUR = 20;

    private final ModErrors errors;
    private final RateLimiter perFarm;

    ModErrorController(ModErrors errors, Clock clock) {
        this.errors = errors;
        this.perFarm = new RateLimiter(clock, MAX_PER_HOUR, Duration.ofHours(1)) {};
    }

    /**
     * @param type  예외 클래스
     * @param stack 메시지를 뺀 스택 트레이스
     * @param os    예: "Windows 11"
     */
    record ModError(
            @NotBlank @Pattern(regexp = "[\\w.+`<>\\[\\], ]+") @Size(max = 200) String type,
            @Size(max = 1000) String message,
            @Size(max = 8000) String stack,
            @NotBlank @Pattern(regexp = "[\\w.+-]+") @Size(max = 32) String modVersion,
            @Size(max = 32) String smapiVersion,
            @Size(max = 32) String gameVersion,
            @Size(max = 100) String os) {}

    @PostMapping("/api/ingest/errors")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void report(@RequestAttribute(IngestAuthInterceptor.FARM_ID_ATTRIBUTE) UUID farmId, @Valid @RequestBody ModError error) {
        if (!perFarm.tryAcquire(farmId.toString())) {
            throw new FarmRateLimitedException();
        }
        errors.record(farmId, error);
    }
}
