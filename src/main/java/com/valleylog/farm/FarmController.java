package com.valleylog.farm;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.valleylog.ClientAddress;
import com.valleylog.farm.FarmService.CreatedFarm;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/api/farms")
public class FarmController {

    private final FarmService service;
    private final FarmCreationLimiter limiter;

    public FarmController(FarmService service, FarmCreationLimiter limiter) {
        this.service = service;
        this.limiter = limiter;
    }

    public record CreateFarmRequest(@Size(max = 100) String name) {}

    /** Registers a farm and returns the ingest token to put in the mod's config. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CreatedFarm create(@Valid @RequestBody(required = false) CreateFarmRequest request, HttpServletRequest http) {
        if (!limiter.tryAcquire(ClientAddress.of(http))) {
            throw new FarmRateLimitedException();
        }
        return service.create(request == null ? null : request.name());
    }

    @GetMapping("/{farmId}")
    public FarmView get(@PathVariable UUID farmId) {
        return service.view(farmId);
    }

    @GetMapping("/{farmId}/history")
    public HistoryView history(@PathVariable UUID farmId) {
        return service.history(farmId);
    }
}
