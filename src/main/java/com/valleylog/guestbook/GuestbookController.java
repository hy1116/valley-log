package com.valleylog.guestbook;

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

import com.valleylog.AccessLog;
import com.valleylog.ClientAddress;
import com.valleylog.farm.IngestAuthInterceptor;
import com.valleylog.farm.InvalidIngestTokenException;
import com.valleylog.guestbook.GuestbookService.CreatedEntry;
import com.valleylog.guestbook.GuestbookService.Guestbook;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Anyone with a farm's link can read its guestbook and write in it, like they can see the farm. */
@RestController
public class GuestbookController {

    static final String DELETE_TOKEN_HEADER = "X-Delete-Token";
    static final String OWNER_TOKEN_HEADER = "X-Guestbook-Owner";

    private final GuestbookService service;
    private final AccessLog accessLog;

    GuestbookController(GuestbookService service, AccessLog accessLog) {
        this.service = service;
        this.accessLog = accessLog;
    }

    public record NewEntry(@NotBlank @Size(max = 30) String author, @NotBlank @Size(max = 300) String body) {}

    public record Closed(@NotNull Boolean closed) {}

    public record Owner(String ownerToken) {}

    @GetMapping("/api/farms/{farmId}/guestbook")
    public Guestbook view(@PathVariable UUID farmId) {
        return service.view(farmId);
    }

    @PostMapping("/api/farms/{farmId}/guestbook")
    @ResponseStatus(HttpStatus.CREATED)
    public CreatedEntry write(@PathVariable UUID farmId, @Valid @RequestBody NewEntry entry, HttpServletRequest request) {
        CreatedEntry created = service.write(farmId, entry.author(), entry.body(), ClientAddress.of(request));
        accessLog.record(AccessLog.Kind.GUESTBOOK_CREATED, farmId, request, created.entry().id().toString());
        return created;
    }

    @DeleteMapping("/api/farms/{farmId}/guestbook/{entryId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID farmId, @PathVariable UUID entryId,
                       @RequestHeader(name = DELETE_TOKEN_HEADER, required = false) String deleteToken,
                       @RequestHeader(name = OWNER_TOKEN_HEADER, required = false) String ownerToken,
                       HttpServletRequest request) {
        service.delete(farmId, entryId, deleteToken, ownerToken);
        accessLog.record(AccessLog.Kind.GUESTBOOK_DELETED, farmId, request, entryId.toString());
    }

    @PutMapping("/api/farms/{farmId}/guestbook/closed")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setClosed(@PathVariable UUID farmId, @Valid @RequestBody Closed change,
                          @RequestHeader(name = OWNER_TOKEN_HEADER, required = false) String ownerToken,
                          HttpServletRequest request) {
        service.setClosed(farmId, change.closed(), ownerToken);
        accessLog.record(AccessLog.Kind.GUESTBOOK_CHANGED, farmId, request, change.closed() ? "closed" : "open");
    }

    /**
     * Trades the farm's key for a secret that only manages the guestbook, so that the browser need not keep the key.
     *
     * @param expected the farm the visitor means, in case the key is another farm's
     */
    @PostMapping("/api/ingest/guestbook-owner")
    public ResponseEntity<Owner> addOwner(@RequestAttribute(IngestAuthInterceptor.FARM_ID_ATTRIBUTE) UUID farmId,
                                          @RequestParam("farmId") UUID expected) {
        if (!farmId.equals(expected)) {
            throw new InvalidIngestTokenException();
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new Owner(service.addOwner(farmId)));
    }
}
