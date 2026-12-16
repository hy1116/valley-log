-- 모드가 게임 속 하루에 한 번 보내는 농장 사진. 농장마다 최신 한 장만 둔다.
CREATE TABLE farm_photos (
    farm_id      UUID         PRIMARY KEY REFERENCES farms (id) ON DELETE CASCADE,
    -- JPEG.
    image        BYTEA        NOT NULL,
    -- 찍었을 때의 농장 속 날짜.
    game_year    INTEGER      NOT NULL,
    game_season  VARCHAR(16)  NOT NULL,
    game_day     INTEGER      NOT NULL,
    received_at  TIMESTAMPTZ  NOT NULL
);

-- 주인이 사진을 껐다. 저장된 사진을 지우고 새 사진도 받지 않는다.
ALTER TABLE farms ADD COLUMN photo_off BOOLEAN NOT NULL DEFAULT FALSE;
