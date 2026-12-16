-- Who changed something, to trace abuse and leaked farm keys. Rows are deleted after 30 days (AccessLog).
-- Never served by the API; read it with scripts/access-log.sh. Only looking at pages is not recorded.
CREATE TABLE access_log (
    id       BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    at       TIMESTAMPTZ  NOT NULL,
    kind     VARCHAR(24)  NOT NULL,
    -- Not a foreign key: the trace outlives the farm.
    farm_id  UUID,
    -- The visitor's address; for IPv6 its /64 network.
    client   VARCHAR(64)  NOT NULL,
    detail   VARCHAR(200)
);

CREATE INDEX access_log_at_idx ON access_log (at);
CREATE INDEX access_log_farm_idx ON access_log (farm_id, kind, id DESC);
