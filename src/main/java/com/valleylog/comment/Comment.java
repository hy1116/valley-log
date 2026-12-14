package com.valleylog.comment;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** A comment on a catalog entry, visible on that entry's detail page for every farm. */
@Entity
@Table(name = "comments")
public class Comment {

    @Id
    private UUID id;

    @Column(name = "item_type", nullable = false, length = 16)
    private String itemType;

    @Column(name = "item_id", nullable = false, length = 64)
    private String itemId;

    @Column(nullable = false, length = 30)
    private String author;

    @Column(nullable = false, length = 1000)
    private String body;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "delete_token_hash", nullable = false, length = 64)
    private String deleteTokenHash;

    protected Comment() {
    }

    Comment(UUID id, String itemType, String itemId, String author, String body, Instant createdAt, String deleteTokenHash) {
        this.id = id;
        this.itemType = itemType;
        this.itemId = itemId;
        this.author = author;
        this.body = body;
        this.createdAt = createdAt;
        this.deleteTokenHash = deleteTokenHash;
    }

    public UUID getId() {
        return id;
    }

    public String getItemType() {
        return itemType;
    }

    public String getItemId() {
        return itemId;
    }

    public String getAuthor() {
        return author;
    }

    public String getBody() {
        return body;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    String getDeleteTokenHash() {
        return deleteTokenHash;
    }
}
