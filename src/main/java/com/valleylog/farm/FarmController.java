package com.valleylog.farm;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.valleylog.AccessLog;
import com.valleylog.ClientAddress;
import com.valleylog.farm.FarmService.CreatedFarm;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/api/farms")
public class FarmController {

    private final FarmService service;
    private final FarmCreationLimiter limiter;
    private final AccessLog accessLog;
    private final PrivateSections privateSections;

    public FarmController(FarmService service, FarmCreationLimiter limiter, AccessLog accessLog, PrivateSections privateSections) {
        this.service = service;
        this.limiter = limiter;
        this.accessLog = accessLog;
        this.privateSections = privateSections;
    }

    public record CreateFarmRequest(@Size(max = 100) String name) {}

    /** 농장을 등록하고, 모드 설정에 넣을 수집 토큰을 돌려준다. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CreatedFarm create(@Valid @RequestBody(required = false) CreateFarmRequest request, HttpServletRequest http) {
        if (!limiter.tryAcquire(ClientAddress.of(http))) {
            throw new FarmRateLimitedException();
        }
        CreatedFarm farm = service.create(request == null ? null : request.name());
        accessLog.record(AccessLog.Kind.FARM_CREATED, farm.farmId(), http, null);
        return farm;
    }

    /** @param ownerToken 주인이면 비공개로 돌린 탭의 데이터도 받는다 */
    @GetMapping("/{farmId}")
    public FarmView get(@PathVariable UUID farmId,
                        @RequestHeader(name = FarmOwners.TOKEN_HEADER, required = false) String ownerToken) {
        return service.view(farmId, ownerToken);
    }

    public record PrivateChange(@NotNull @Size(max = 10) List<@NotNull @Pattern(regexp = "goals|storage|mods") String> sections) {}

    /** 주인이 탭을 비공개로 돌리거나 다시 공개한다. 목록에 없는 탭은 공개된다. */
    @PutMapping("/{farmId}/private-sections")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setPrivate(@PathVariable UUID farmId, @Valid @RequestBody PrivateChange change,
                           @RequestHeader(name = FarmOwners.TOKEN_HEADER, required = false) String ownerToken) {
        privateSections.set(farmId, change.sections(), ownerToken);
    }

    /** @param name 비우면 게임 속 이름으로 돌아간다 */
    public record NewName(@Size(max = 30) String name) {}

    @PutMapping("/{farmId}/name")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void rename(@PathVariable UUID farmId, @Valid @RequestBody NewName change,
                       @RequestHeader(name = FarmOwners.TOKEN_HEADER, required = false) String ownerToken) {
        service.rename(farmId, change.name(), ownerToken);
    }

    @GetMapping("/{farmId}/history")
    public HistoryView history(@PathVariable UUID farmId) {
        return service.history(farmId);
    }
}
