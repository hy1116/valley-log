-- Feedback visitors send to the operator. Never served by the API; read it with scripts/feedback.sh.
CREATE TABLE feedback (
    id          UUID          PRIMARY KEY,
    category    VARCHAR(16)   NOT NULL,
    body        TEXT          NOT NULL,
    -- How to reach the sender, if they want a reply.
    contact     VARCHAR(100),
    -- Path of the page the sender came from.
    page        VARCHAR(200),
    created_at  TIMESTAMPTZ   NOT NULL
);

CREATE INDEX feedback_created_idx ON feedback (created_at DESC);
