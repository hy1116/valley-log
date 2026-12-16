package com.valleylog.guestbook;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.valleylog.AccessLog;
import com.valleylog.ClientAddress;
import com.valleylog.farm.FarmOwners;
import com.valleylog.guestbook.GuestbookService.CreatedEntry;
import com.valleylog.guestbook.GuestbookService.Guestbook;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** 농장 링크를 아는 사람은 누구나 읽을 수 있고, 자기 농장의 주인으로 확인된 브라우저만 그 농장의 이름으로 쓸 수 있다. */
@RestController
public class GuestbookController {

    static final String DELETE_TOKEN_HEADER = "X-Delete-Token";

    private final GuestbookService service;
    private final AccessLog accessLog;

    GuestbookController(GuestbookService service, AccessLog accessLog) {
        this.service = service;
        this.accessLog = accessLog;
    }

    /** @param writerId 방문한 농장이 아니라 글쓴이의 농장. {@link FarmOwners#TOKEN_HEADER}도 이 농장의 것이다 */
    public record NewEntry(@NotNull UUID writerId, @NotBlank @Size(max = 300) String body) {}

    public record Closed(@NotNull Boolean closed) {}

    @GetMapping("/api/farms/{farmId}/guestbook")
    public Guestbook view(@PathVariable UUID farmId) {
        return service.view(farmId);
    }

    @PostMapping("/api/farms/{farmId}/guestbook")
    @ResponseStatus(HttpStatus.CREATED)
    public CreatedEntry write(@PathVariable UUID farmId, @Valid @RequestBody NewEntry entry,
                              @RequestHeader(name = FarmOwners.TOKEN_HEADER, required = false) String ownerToken,
                              HttpServletRequest request) {
        CreatedEntry created = service.write(farmId, entry.writerId(), ownerToken, entry.body(), ClientAddress.of(request));
        accessLog.record(AccessLog.Kind.GUESTBOOK_CREATED, farmId, request, created.entry().id().toString());
        return created;
    }

    @DeleteMapping("/api/farms/{farmId}/guestbook/{entryId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID farmId, @PathVariable UUID entryId,
                       @RequestHeader(name = DELETE_TOKEN_HEADER, required = false) String deleteToken,
                       @RequestHeader(name = FarmOwners.TOKEN_HEADER, required = false) String ownerToken,
                       HttpServletRequest request) {
        service.delete(farmId, entryId, deleteToken, ownerToken);
        accessLog.record(AccessLog.Kind.GUESTBOOK_DELETED, farmId, request, entryId.toString());
    }

    @PutMapping("/api/farms/{farmId}/guestbook/closed")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setClosed(@PathVariable UUID farmId, @Valid @RequestBody Closed change,
                          @RequestHeader(name = FarmOwners.TOKEN_HEADER, required = false) String ownerToken,
                          HttpServletRequest request) {
        service.setClosed(farmId, change.closed(), ownerToken);
        accessLog.record(AccessLog.Kind.GUESTBOOK_CHANGED, farmId, request, change.closed() ? "closed" : "open");
    }
}
