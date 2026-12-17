-- 주인이 직접 적는 목표(section = 'custom'): title이 그 내용이고, item_id는 목표마다 새로 만든 값이다.
-- 게임이 확인할 수 없으니 주인이 직접 체크한다. 다른 목표는 NULL이다.
ALTER TABLE farm_goals ADD COLUMN title VARCHAR(100);
