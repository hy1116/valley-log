-- 운영자의 답변. 피드백을 보낸 브라우저는 그때 받은 비밀값으로 자기 피드백과 답변만 읽는다.
-- 해시는 비밀값의 SHA-256이고, 답변이 생기기 전에 보낸 피드백에는 없다.
ALTER TABLE feedback ADD COLUMN reply_token_hash VARCHAR(64) UNIQUE;
ALTER TABLE feedback ADD COLUMN reply TEXT;
ALTER TABLE feedback ADD COLUMN replied_at TIMESTAMPTZ;
