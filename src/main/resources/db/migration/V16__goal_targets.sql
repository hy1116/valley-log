-- 숫자 목표(section = 'count'): item_id는 무엇을 세는지(money, fish …), target은 도달할 숫자다.
-- 항목 목표는 NULL이다. 농부마다 세는 것 하나에 목표 하나라서, 새 숫자를 정하면 이 값을 바꾼다.
ALTER TABLE farm_goals ADD COLUMN target BIGINT;
