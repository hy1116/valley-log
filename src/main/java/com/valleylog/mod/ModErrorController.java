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
 * Takes errors from the mod, with the farm's key. Write-only: the operator sees them on the operator's site. Off until
 * the privacy page and a notice say that mods send them.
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
     * @param type  the exception's class
     * @param stack the stack trace, without the message
     * @param os    such as "Windows 11"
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
