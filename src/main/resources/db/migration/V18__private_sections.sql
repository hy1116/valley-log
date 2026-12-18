-- 주인이 비공개로 돌린 탭(storage, mods, goals). 주인으로 확인된 브라우저가 아니면 그 탭의 데이터를 보내지 않는다.
ALTER TABLE farms ADD COLUMN private_sections TEXT[] NOT NULL DEFAULT '{}';
