package com.valleylog.guide;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.valleylog.AccessLog;
import com.valleylog.ClientAddress;
import com.valleylog.farm.FarmOwners;
import com.valleylog.guide.GuideService.CreatedGuide;
import com.valleylog.guide.GuideService.GuidePage;
import com.valleylog.guide.GuideService.GuideView;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * 모든 농장이 함께 쓰는 공략 게시판. 누구나 읽을 수 있고, {@link FarmOwners 농장 주인}으로 확인된 브라우저만 그 농장의
 * 이름으로 쓸 수 있다. 쓸 때 돌려준 토큰이 있어야만 고치거나 지울 수 있다.
 */
@RestController
@RequestMapping("/api/guides")
public class GuideController {

    static final String EDIT_TOKEN_HEADER = "X-Edit-Token";

    private final GuideService service;
    private final AccessLog accessLog;

    public GuideController(GuideService service, AccessLog accessLog) {
        this.service = service;
        this.accessLog = accessLog;
    }

    public record NewGuide(
            @NotBlank @Size(max = 16) String category,
            @NotBlank @Size(max = 100) String title,
            @NotNull UUID farmId,
            @NotBlank @Size(max = 20000) String body) {}

    public record GuideChange(
            @NotBlank @Size(max = 16) String category,
            @NotBlank @Size(max = 100) String title,
            @NotBlank @Size(max = 20000) String body) {}

    /** 최신순, 한 페이지에 20개. {@code q}는 제목과 본문에서 찾는다. */
    @GetMapping
    public GuidePage list(@RequestParam(required = false) String category, @RequestParam(required = false) String q,
                          @RequestParam(defaultValue = "0") int page) {
        return service.list(category, q, page);
    }

    @GetMapping("/{id}")
    public GuideView get(@PathVariable UUID id) {
        return service.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CreatedGuide create(@Valid @RequestBody NewGuide guide,
                               @RequestHeader(name = FarmOwners.TOKEN_HEADER, required = false) String ownerToken,
                               HttpServletRequest request) {
        CreatedGuide created = service.create(guide.category(), guide.title(), guide.farmId(), ownerToken, guide.body(),
                ClientAddress.of(request));
        accessLog.record(AccessLog.Kind.GUIDE_CREATED, guide.farmId(), request, created.guide().id().toString());
        return created;
    }

    @PutMapping("/{id}")
    public GuideView update(@PathVariable UUID id, @RequestHeader(name = EDIT_TOKEN_HEADER, required = false) String token,
                            @Valid @RequestBody GuideChange change, HttpServletRequest request) {
        GuideView updated = service.update(id, token, change.category(), change.title(), change.body());
        accessLog.record(AccessLog.Kind.GUIDE_UPDATED, null, request, id.toString());
        return updated;
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id, @RequestHeader(name = EDIT_TOKEN_HEADER, required = false) String token,
                       HttpServletRequest request) {
        service.delete(id, token);
        accessLog.record(AccessLog.Kind.GUIDE_DELETED, null, request, id.toString());
    }
}
