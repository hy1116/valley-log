-- How often each API is called, and how fast it answers, by hour. Only counts: nothing about visitors.
-- Rows are deleted after 90 days (ApiTraffic).
CREATE TABLE api_traffic (
    hour          TIMESTAMPTZ  NOT NULL,
    method        VARCHAR(10)  NOT NULL,
    -- The pattern, such as /api/farms/{farmId}, not the address called.
    route         VARCHAR(200) NOT NULL,
    requests      BIGINT       NOT NULL,
    client_errors BIGINT       NOT NULL,
    server_errors BIGINT       NOT NULL,
    total_micros  BIGINT       NOT NULL,
    max_micros    BIGINT       NOT NULL,
    PRIMARY KEY (hour, method, route)
);

-- When the game first sent data, to tell the operator about newly linked farms. For farms linked before this
-- migration it is only known that it was no later than their last sync.
ALTER TABLE farms ADD COLUMN linked_at TIMESTAMPTZ;
UPDATE farms SET linked_at = snapshot_received_at
 WHERE snapshot ->> 'timeOfDay' IS NOT NULL OR snapshot ->> 'installId' IS NOT NULL;
