package com.valleylog.comment;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** 카탈로그 항목에 달린 댓글. 모든 농장에서 그 항목의 상세 페이지에 보인다. */
@Entity
@Table(name = "comments")
public class Comment {

    @Id
    private UUID id;

    @Column(name = "item_type", nullable = false, length = 16)
    private String itemType;

    @Column(name = "item_id", nullable = false, length = 64)
    private String itemId;

    /** 댓글을 쓸 때의 농장 이름. 농장 주인만 쓸 수 있게 되기 전의 댓글은 닉네임이다. */
    @Column(nullable = false, length = 100)
    private String author;

    @Column(nullable = false, length = 1000)
    private String body;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "delete_token_hash", nullable = false, length = 64)
    private String deleteTokenHash;

    /** 답글이면 원댓글. 답글에는 답글을 달지 않는다. */
    @Column(name = "parent_id")
    private UUID parentId;

    /** 답글이 남아 있어서 자리만 남긴 댓글. 이름과 내용은 비어 있다. */
    @Column(nullable = false)
    private boolean deleted;

    protected Comment() {
    }

    Comment(UUID id, String itemType, String itemId, String author, String body, Instant createdAt, String deleteTokenHash,
            UUID parentId) {
        this.id = id;
        this.itemType = itemType;
        this.itemId = itemId;
        this.author = author;
        this.body = body;
        this.createdAt = createdAt;
        this.deleteTokenHash = deleteTokenHash;
        this.parentId = parentId;
    }

    void clear() {
        author = "";
        body = "";
        deleteTokenHash = "";
        deleted = true;
    }

    public UUID getParentId() {
        return parentId;
    }

    public boolean isDeleted() {
        return deleted;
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
