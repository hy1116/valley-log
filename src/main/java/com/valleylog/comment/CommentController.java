package com.valleylog.comment;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.valleylog.AccessLog;
import com.valleylog.ClientAddress;
import com.valleylog.comment.CommentService.CommentView;
import com.valleylog.comment.CommentService.CreatedComment;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Comments on catalog entries ({@code itemType} is "fish", "museum", "cooking", "villagers", "shipping", "crafting" or "bundleItems") and on
 * guides ("guides", by guide id), shared by all farms.
 * Anyone can post; a comment can be deleted only with the token returned when it was posted.
 */
@RestController
@RequestMapping("/api/comments")
public class CommentController {

    static final String DELETE_TOKEN_HEADER = "X-Delete-Token";

    private final CommentService service;
    private final AccessLog accessLog;

    public CommentController(CommentService service, AccessLog accessLog) {
        this.service = service;
        this.accessLog = accessLog;
    }

    public record NewComment(@NotBlank @Size(max = 30) String author, @NotBlank @Size(max = 1000) String body) {}

    @GetMapping("/{itemType}/{itemId}")
    public List<CommentView> list(@PathVariable String itemType, @PathVariable String itemId) {
        return service.list(itemType, itemId);
    }

    @PostMapping("/{itemType}/{itemId}")
    @ResponseStatus(HttpStatus.CREATED)
    public CreatedComment create(@PathVariable String itemType, @PathVariable String itemId,
                                 @Valid @RequestBody NewComment comment, HttpServletRequest request) {
        CreatedComment created = service.create(itemType, itemId, comment.author(), comment.body(), ClientAddress.of(request));
        accessLog.record(AccessLog.Kind.COMMENT_CREATED, null, request, created.comment().id().toString());
        return created;
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id, @RequestHeader(name = DELETE_TOKEN_HEADER, required = false) String token,
                       HttpServletRequest request) {
        service.delete(id, token);
        accessLog.record(AccessLog.Kind.COMMENT_DELETED, null, request, id.toString());
    }
}
