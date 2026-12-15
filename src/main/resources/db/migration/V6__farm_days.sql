-- One record per in-game day of each save, for the growth charts. Written again with every snapshot of that day.
CREATE TABLE farm_days (
    farm_id      UUID         NOT NULL REFERENCES farms (id) ON DELETE CASCADE,
    -- The host's id in the game: one farm (token) can be used with several saves.
    save_id      BIGINT       NOT NULL,
    -- Days since spring 1 of year 1, which is 0.
    day          INTEGER      NOT NULL,
    captured_at  TIMESTAMPTZ  NOT NULL,
    record       JSONB        NOT NULL,
    PRIMARY KEY (farm_id, save_id, day)
);
