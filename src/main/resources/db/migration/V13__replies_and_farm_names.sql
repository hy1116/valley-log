-- 답글은 원댓글을 가리키고, 답글에는 다시 답글을 달지 않는다. 공략을 지우면 답글까지 한꺼번에 사라진다.
ALTER TABLE comments ADD COLUMN parent_id UUID REFERENCES comments (id) ON DELETE CASCADE;
-- 답글이 있는 댓글을 지우면 이름과 내용만 비우고 자리를 남긴다.
ALTER TABLE comments ADD COLUMN deleted BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX comments_parent_idx ON comments (parent_id, created_at) WHERE parent_id IS NOT NULL;

-- 공략과 방명록의 author도 이제 닉네임이 아니라 농장 이름이다. 예전 글의 닉네임은 그대로 둔다.
ALTER TABLE guides ALTER COLUMN author TYPE VARCHAR(100);
ALTER TABLE guestbook_entries ALTER COLUMN author TYPE VARCHAR(100);
