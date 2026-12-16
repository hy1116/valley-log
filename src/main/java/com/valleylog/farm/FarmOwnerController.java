package com.valleylog.farm;

import java.util.List;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.valleylog.farm.FarmGoals.Goal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** 주인 확인과 목표. 목표는 농장처럼 링크를 아는 사람이면 볼 수 있고, 주인만 바꿀 수 있다. */
@RestController
public class FarmOwnerController {

    private final FarmOwners owners;
    private final FarmGoals goals;

    FarmOwnerController(FarmOwners owners, FarmGoals goals) {
        this.owners = owners;
        this.goals = goals;
    }

    public record Owner(String ownerToken) {}

    public record NewGoal(@NotNull Double farmerId, @NotBlank @Size(max = 16) String section, @NotBlank @Size(max = 100) String itemId) {}

    /**
     * 농장 열쇠를 확인하고 {@link FarmOwners 주인의 비밀값}을 준다.
     *
     * @param expected 방문자가 관리하려는 농장. 열쇠가 다른 농장의 것일 때를 대비한다
     */
    @PostMapping("/api/ingest/owner")
    public ResponseEntity<Owner> addOwner(@RequestAttribute(IngestAuthInterceptor.FARM_ID_ATTRIBUTE) UUID farmId,
                                          @RequestParam("farmId") UUID expected) {
        if (!farmId.equals(expected)) {
            throw new InvalidIngestTokenException();
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new Owner(owners.add(farmId)));
    }

    @GetMapping("/api/farms/{farmId}/goals")
    public List<Goal> goals(@PathVariable UUID farmId) {
        return goals.list(farmId);
    }

    @PostMapping("/api/farms/{farmId}/goals")
    @ResponseStatus(HttpStatus.CREATED)
    public Goal addGoal(@PathVariable UUID farmId, @Valid @RequestBody NewGoal goal,
                        @RequestHeader(name = FarmOwners.TOKEN_HEADER, required = false) String ownerToken) {
        return goals.add(farmId, goal.farmerId(), goal.section(), goal.itemId(), ownerToken);
    }

    @DeleteMapping("/api/farms/{farmId}/goals/{goalId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteGoal(@PathVariable UUID farmId, @PathVariable UUID goalId,
                           @RequestHeader(name = FarmOwners.TOKEN_HEADER, required = false) String ownerToken) {
        goals.delete(farmId, goalId, ownerToken);
    }
}
