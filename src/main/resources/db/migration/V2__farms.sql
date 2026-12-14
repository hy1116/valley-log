CREATE TABLE farms (
    id                  UUID         PRIMARY KEY,
    name                VARCHAR(100),
    ingest_token_hash   VARCHAR(64)  NOT NULL UNIQUE,
    created_at          TIMESTAMPTZ  NOT NULL,
    snapshot            JSONB,
    snapshot_captured_at TIMESTAMPTZ,
    snapshot_received_at TIMESTAMPTZ
);
