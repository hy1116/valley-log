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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.valleylog.farm.FarmGoals.Goal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** 주인 확인과 목표. 목표는 농장처럼 링크를 아는 사람이면 볼 수 있고(주인이 비공개로 돌리지 않았으면), 주인만 바꿀 수 있다. */
@RestController
public class FarmOwnerController {

    private final FarmOwners owners;
    private final OwnerCodes codes;
    private final FarmGoals goals;
    private final PrivateSections privateSections;

    FarmOwnerController(FarmOwners owners, OwnerCodes codes, FarmGoals goals, PrivateSections privateSections) {
        this.owners = owners;
        this.codes = codes;
        this.goals = goals;
        this.privateSections = privateSections;
    }

    public record Owner(String ownerToken) {}

    public record OwnerCode(@NotBlank @Size(max = 100) String code) {}

    /**
     * @param itemId 직접 적는 목표(section = custom)면 없다
     * @param target 숫자 목표(section = count)가 도달할 숫자. 항목 목표면 없다
     * @param title  직접 적는 목표의 내용. 길이는 {@link FarmGoals#addCustom}이 확인한다
     */
    public record NewGoal(@NotNull Double farmerId, @NotBlank @Size(max = 16) String section, @Size(max = 100) String itemId,
                          @Min(1) Long target, @Size(max = 1000) String title) {}

    public record GoalDone(@NotNull Boolean done) {}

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

    /** 모드가 대시보드를 열 때 주소에 붙일 {@link OwnerCodes 코드}를 준다. */
    @PostMapping("/api/ingest/owner-code")
    public ResponseEntity<OwnerCode> createCode(@RequestAttribute(IngestAuthInterceptor.FARM_ID_ATTRIBUTE) UUID farmId,
                                                @RequestAttribute(IngestAuthInterceptor.TOKEN_ATTRIBUTE) String key) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new OwnerCode(codes.create(farmId, key)));
    }

    /** 게임에서 열린 브라우저가 코드를 주인의 비밀값으로 바꾼다. */
    @PostMapping("/api/farms/{farmId}/owner")
    public ResponseEntity<Owner> redeemCode(@PathVariable UUID farmId, @Valid @RequestBody OwnerCode code) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new Owner(codes.redeem(farmId, code.code())));
    }

    /** 주인이 목표 탭을 비공개로 돌렸으면 주인에게만 보인다. 다른 사람은 빈 목록을 받는다. */
    @GetMapping("/api/farms/{farmId}/goals")
    public List<Goal> goals(@PathVariable UUID farmId,
                            @RequestHeader(name = FarmOwners.TOKEN_HEADER, required = false) String ownerToken) {
        List<Goal> all = goals.list(farmId);
        return privateSections.hiddenFrom(farmId, ownerToken).contains(PrivateSections.GOALS) ? List.of() : all;
    }

    @PostMapping("/api/farms/{farmId}/goals")
    @ResponseStatus(HttpStatus.CREATED)
    public Goal addGoal(@PathVariable UUID farmId, @Valid @RequestBody NewGoal goal,
                        @RequestHeader(name = FarmOwners.TOKEN_HEADER, required = false) String ownerToken) {
        if (goal.section().equals(FarmGoals.CUSTOM)) {
            return goals.addCustom(farmId, goal.farmerId(), goal.title(), ownerToken);
        }
        return goals.add(farmId, goal.farmerId(), goal.section(), goal.itemId(), goal.target(), ownerToken);
    }

    /** 직접 적은 목표를 체크하거나 푼다. */
    @PutMapping("/api/farms/{farmId}/goals/{goalId}/done")
    public Goal setGoalDone(@PathVariable UUID farmId, @PathVariable UUID goalId, @Valid @RequestBody GoalDone done,
                            @RequestHeader(name = FarmOwners.TOKEN_HEADER, required = false) String ownerToken) {
        return goals.setDone(farmId, goalId, done.done(), ownerToken);
    }

    @DeleteMapping("/api/farms/{farmId}/goals/{goalId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteGoal(@PathVariable UUID farmId, @PathVariable UUID goalId,
                           @RequestHeader(name = FarmOwners.TOKEN_HEADER, required = false) String ownerToken) {
        goals.delete(farmId, goalId, ownerToken);
    }
}
