-- Guides (공략) anyone can write, shared by every farm. Comments on a guide are in comments (item_type 'guides').
CREATE TABLE guides (
    id               UUID          PRIMARY KEY,
    category         VARCHAR(16)   NOT NULL,
    title            VARCHAR(100)  NOT NULL,
    author           VARCHAR(30)   NOT NULL,
    body             TEXT          NOT NULL,
    created_at       TIMESTAMPTZ   NOT NULL,
    updated_at       TIMESTAMPTZ   NOT NULL,
    -- SHA-256 of the secret given to the writer, who needs it to edit or delete the guide.
    edit_token_hash  VARCHAR(64)   NOT NULL
);

CREATE INDEX guides_created_idx ON guides (created_at DESC);
CREATE INDEX guides_category_idx ON guides (category, created_at DESC);
