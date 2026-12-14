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

import com.valleylog.comment.CommentService.CommentView;
import com.valleylog.comment.CommentService.CreatedComment;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Comments on catalog entries ({@code itemType} is "fish", "museum", "cooking", "villagers", "shipping" or "crafting"), shared by all farms.
 * Anyone can post; a comment can be deleted only with the token returned when it was posted.
 */
@RestController
@RequestMapping("/api/comments")
public class CommentController {

    static final String DELETE_TOKEN_HEADER = "X-Delete-Token";

    private final CommentService service;

    public CommentController(CommentService service) {
        this.service = service;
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
        return service.create(itemType, itemId, comment.author(), comment.body(), client(request));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id, @RequestHeader(name = DELETE_TOKEN_HEADER, required = false) String token) {
        service.delete(id, token);
    }

    /** The visitor's address; behind the local Cloudflare tunnel, the one Cloudflare reports. */
    private static String client(HttpServletRequest request) {
        String remote = request.getRemoteAddr();
        String viaCloudflare = request.getHeader("CF-Connecting-IP");
        if (viaCloudflare != null && !viaCloudflare.isBlank() && isLoopback(remote)) {
            return viaCloudflare.strip();
        }
        return remote;
    }

    private static boolean isLoopback(String address) {
        return address != null && (address.startsWith("127.") || address.equals("::1") || address.equals("0:0:0:0:0:0:0:1"));
    }
}
