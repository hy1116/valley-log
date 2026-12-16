-- 새 댓글의 author는 닉네임이 아니라 농장 이름이고, 농장 이름은 100자까지 된다. 예전 댓글의 닉네임은 그대로 둔다.
ALTER TABLE comments ALTER COLUMN author TYPE VARCHAR(100);
