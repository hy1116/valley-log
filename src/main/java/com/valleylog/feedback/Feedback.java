package com.valleylog.feedback;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** 방문자가 운영자에게 보낸 메시지. */
@Entity
@Table(name = "feedback")
public class Feedback {

    @Id
    private UUID id;

    @Column(nullable = false, length = 16)
    private String category;

    @Column(nullable = false, columnDefinition = "text")
    private String body;

    @Column(length = 100)
    private String contact;

    @Column(length = 200)
    private String page;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    /** 답변이 생기기 전에 보낸 피드백이면 null. */
    @Column(name = "reply_token_hash", length = 64)
    private String replyTokenHash;

    /** 운영자의 답변. 운영자 사이트에서만 쓴다. */
    @Column(insertable = false, updatable = false, columnDefinition = "text")
    private String reply;

    @Column(name = "replied_at", insertable = false, updatable = false)
    private Instant repliedAt;

    protected Feedback() {
    }

    Feedback(UUID id, String category, String body, String contact, String page, Instant createdAt, String replyTokenHash) {
        this.id = id;
        this.category = category;
        this.body = body;
        this.contact = contact;
        this.page = page;
        this.createdAt = createdAt;
        this.replyTokenHash = replyTokenHash;
    }

    public UUID getId() {
        return id;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public String getReply() {
        return reply;
    }

    public Instant getRepliedAt() {
        return repliedAt;
    }

    public String getCategory() {
        return category;
    }

    public String getBody() {
        return body;
    }

    public String getContact() {
        return contact;
    }

    public String getPage() {
        return page;
    }
}
