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
import com.valleylog.guide.GuideService.CreatedGuide;
import com.valleylog.guide.GuideService.GuidePage;
import com.valleylog.guide.GuideService.GuideView;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * The guide board (공략 게시판), shared by all farms. Anyone can write; a guide can be edited or deleted only with
 * the token returned when it was written.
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
            @NotBlank @Size(max = 30) String author,
            @NotBlank @Size(max = 20000) String body) {}

    public record GuideChange(
            @NotBlank @Size(max = 16) String category,
            @NotBlank @Size(max = 100) String title,
            @NotBlank @Size(max = 20000) String body) {}

    /** Newest first, 20 per page; {@code q} searches titles and bodies. */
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
    public CreatedGuide create(@Valid @RequestBody NewGuide guide, HttpServletRequest request) {
        CreatedGuide created = service.create(guide.category(), guide.title(), guide.author(), guide.body(),
                ClientAddress.of(request));
        accessLog.record(AccessLog.Kind.GUIDE_CREATED, null, request, created.guide().id().toString());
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
