package com.valleylog.feedback;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** A message from a visitor to the operator. */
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

    protected Feedback() {
    }

    Feedback(UUID id, String category, String body, String contact, String page, Instant createdAt) {
        this.id = id;
        this.category = category;
        this.body = body;
        this.contact = contact;
        this.page = page;
        this.createdAt = createdAt;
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
