package com.valleylog.farm;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** A farm being tracked. The latest snapshot is stored as JSON; progress is computed on read. */
@Entity
@Table(name = "farms")
public class Farm {

    @Id
    private UUID id;

    private String name;

    @Column(name = "ingest_token_hash", nullable = false, unique = true, length = 64)
    private String ingestTokenHash;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    /** Serialized {@link FarmSnapshot}. Written only through {@link FarmRepository#applySnapshot}. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "snapshot", insertable = false, updatable = false)
    private String snapshot;

    @Column(name = "snapshot_captured_at", insertable = false, updatable = false)
    private Instant snapshotCapturedAt;

    @Column(name = "snapshot_received_at", insertable = false, updatable = false)
    private Instant snapshotReceivedAt;

    /** When the game first sent data. Written only through {@link FarmRepository#link}. */
    @Column(name = "linked_at", insertable = false, updatable = false)
    private Instant linkedAt;

    protected Farm() {
    }

    Farm(UUID id, String name, String ingestTokenHash, Instant createdAt) {
        this.id = id;
        this.name = name;
        this.ingestTokenHash = ingestTokenHash;
        this.createdAt = createdAt;
    }

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public String getSnapshot() {
        return snapshot;
    }

    public Instant getSnapshotCapturedAt() {
        return snapshotCapturedAt;
    }

    public Instant getLinkedAt() {
        return linkedAt;
    }

    public Instant getSnapshotReceivedAt() {
        return snapshotReceivedAt;
    }
}
