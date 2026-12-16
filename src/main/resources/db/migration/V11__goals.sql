-- 주인으로 확인된 브라우저는 이제 방명록뿐 아니라 목표도 관리한다.
ALTER TABLE guestbook_owners RENAME TO farm_owners;
ALTER INDEX guestbook_owners_farm_idx RENAME TO farm_owners_farm_idx;

-- 농장 주인이 농부마다 정한 목표. 한 번 달성하면 기록이 남는다.
CREATE TABLE farm_goals (
    id           UUID         PRIMARY KEY,
    farm_id      UUID         NOT NULL REFERENCES farms (id) ON DELETE CASCADE,
    -- 게임 속 농부 id.
    farmer_id    BIGINT       NOT NULL,
    -- 대시보드의 섹션과 그 안의 항목 id. 예: fish, 128.
    section      VARCHAR(16)  NOT NULL,
    item_id      VARCHAR(100) NOT NULL,
    created_at   TIMESTAMPTZ  NOT NULL,
    -- 달성한 것을 확인한 시각과 그때의 게임 속 날짜. 아직이면 NULL.
    done_at      TIMESTAMPTZ,
    done_year    INTEGER,
    done_season  VARCHAR(16),
    done_day     INTEGER,
    UNIQUE (farm_id, farmer_id, section, item_id)
);
