package com.valleylog.farm;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** 추적하는 농장. 최신 스냅샷을 JSON으로 저장하고, 진행도는 읽을 때 계산한다. */
@Entity
@Table(name = "farms")
public class Farm {

    @Id
    private UUID id;

    /** 주인이 붙인 별명. 없으면 게임 속 이름으로 보인다. */
    private String name;

    @Column(name = "ingest_token_hash", nullable = false, unique = true, length = 64)
    private String ingestTokenHash;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    /** 직렬화한 {@link FarmSnapshot}. {@link FarmRepository#applySnapshot}으로만 쓴다. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "snapshot", insertable = false, updatable = false)
    private String snapshot;

    @Column(name = "snapshot_captured_at", insertable = false, updatable = false)
    private Instant snapshotCapturedAt;

    @Column(name = "snapshot_received_at", insertable = false, updatable = false)
    private Instant snapshotReceivedAt;

    /** 게임이 처음 데이터를 보낸 시각. {@link FarmRepository#link}로만 쓴다. */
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
