-- Comments on catalog entries (fish, museum items, recipes, villagers), shared by every farm.
CREATE TABLE comments (
    id                  UUID          PRIMARY KEY,
    item_type           VARCHAR(16)   NOT NULL,
    item_id             VARCHAR(64)   NOT NULL,
    author              VARCHAR(30)   NOT NULL,
    body                VARCHAR(1000) NOT NULL,
    created_at          TIMESTAMPTZ   NOT NULL,
    -- SHA-256 of the secret given to the writer, who needs it to delete the comment.
    delete_token_hash   VARCHAR(64)   NOT NULL
);

CREATE INDEX comments_item_idx ON comments (item_type, item_id, created_at DESC);
