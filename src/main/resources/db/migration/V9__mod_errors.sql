-- Errors inside the mod, as it reports them. One row per error, farm and mod version, counting how often it came.
-- Paths and keys are taken out before storing. Rows are deleted 90 days after the last report (ModErrors).
CREATE TABLE mod_errors (
    -- Hash of the type and stack: the same error has the same one on every farm.
    fingerprint   VARCHAR(64)   NOT NULL,
    farm_id       UUID          NOT NULL REFERENCES farms (id) ON DELETE CASCADE,
    mod_version   VARCHAR(32)   NOT NULL,
    type          VARCHAR(200)  NOT NULL,
    message       VARCHAR(1000),
    stack         VARCHAR(8000),
    smapi_version VARCHAR(32),
    game_version  VARCHAR(32),
    os            VARCHAR(100),
    reports       BIGINT        NOT NULL,
    first_at      TIMESTAMPTZ   NOT NULL,
    last_at       TIMESTAMPTZ   NOT NULL,
    PRIMARY KEY (fingerprint, farm_id, mod_version)
);

CREATE INDEX mod_errors_farm_idx ON mod_errors (farm_id, last_at DESC);
