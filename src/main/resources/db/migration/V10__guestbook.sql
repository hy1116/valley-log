-- 농장 대시보드를 구경한 방문자가 주인에게 남긴 글.
CREATE TABLE guestbook_entries (
    id                  UUID          PRIMARY KEY,
    farm_id             UUID          NOT NULL REFERENCES farms (id) ON DELETE CASCADE,
    author              VARCHAR(30)   NOT NULL,
    body                VARCHAR(300)  NOT NULL,
    -- 글을 쓸 때의 농장 속 날짜.
    game_year           INTEGER       NOT NULL,
    game_season         VARCHAR(16)   NOT NULL,
    game_day            INTEGER       NOT NULL,
    created_at          TIMESTAMPTZ   NOT NULL,
    -- 글쓴이에게 준 비밀값의 SHA-256. 글을 지울 때 그 값이 필요하다.
    delete_token_hash   VARCHAR(64)   NOT NULL
);

CREATE INDEX guestbook_entries_farm_idx ON guestbook_entries (farm_id, created_at DESC);

-- 농장의 방명록만 관리할 수 있는 브라우저. 농장 열쇠를 확인하고 내주며, 열쇠를 바꾸면 사라진다.
CREATE TABLE guestbook_owners (
    token_hash  VARCHAR(64)  PRIMARY KEY,
    farm_id     UUID         NOT NULL REFERENCES farms (id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ  NOT NULL
);

CREATE INDEX guestbook_owners_farm_idx ON guestbook_owners (farm_id, created_at DESC);

ALTER TABLE farms ADD COLUMN guestbook_closed BOOLEAN NOT NULL DEFAULT FALSE;
