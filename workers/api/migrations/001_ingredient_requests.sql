CREATE TABLE IF NOT EXISTS ingredient_requests (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, normalized TEXT NOT NULL,
 brand TEXT NOT NULL, notes TEXT NOT NULL, product_url TEXT NOT NULL,
 created INTEGER NOT NULL, request_count INTEGER NOT NULL DEFAULT 1,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','added','declined'))
);
CREATE UNIQUE INDEX IF NOT EXISTS pending_ingredient_name ON ingredient_requests(normalized) WHERE status='pending';
CREATE TABLE IF NOT EXISTS ingredient_request_users (
 request_id TEXT NOT NULL REFERENCES ingredient_requests(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 PRIMARY KEY(request_id,user_id)
);
