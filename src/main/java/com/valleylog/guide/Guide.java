package com.valleylog.guide;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** A guide (공략) on the board, shared by every farm. */
@Entity
@Table(name = "guides")
public class Guide {

    @Id
    private UUID id;

    @Column(nullable = false, length = 16)
    private String category;

    @Column(nullable = false, length = 100)
    private String title;

    @Column(nullable = false, length = 30)
    private String author;

    @Column(nullable = false, columnDefinition = "text")
    private String body;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "edit_token_hash", nullable = false, length = 64)
    private String editTokenHash;

    protected Guide() {
    }

    Guide(UUID id, String category, String title, String author, String body, Instant createdAt, String editTokenHash) {
        this.id = id;
        this.category = category;
        this.title = title;
        this.author = author;
        this.body = body;
        this.createdAt = createdAt;
        this.updatedAt = createdAt;
        this.editTokenHash = editTokenHash;
    }

    void update(String category, String title, String body, Instant now) {
        this.category = category;
        this.title = title;
        this.body = body;
        this.updatedAt = now;
    }

    public UUID getId() {
        return id;
    }

    public String getCategory() {
        return category;
    }

    public String getTitle() {
        return title;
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

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    String getEditTokenHash() {
        return editTokenHash;
    }
}
