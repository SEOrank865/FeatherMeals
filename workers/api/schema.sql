CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, display TEXT NOT NULL DEFAULT 'Hiker'
);
CREATE TABLE IF NOT EXISTS links (
 digest TEXT PRIMARY KEY, email TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 digest TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users ON DELETE CASCADE, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS work (
 user TEXT NOT NULL REFERENCES users ON DELETE CASCADE, kind TEXT NOT NULL, id TEXT NOT NULL,
 updated_at INTEGER NOT NULL, data TEXT, PRIMARY KEY(user,kind,id)
);
CREATE TABLE IF NOT EXISTS limits (
 bucket TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS meals (
 id TEXT PRIMARY KEY, author TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
 content TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'published', created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS published ON meals(status,created);
CREATE TABLE IF NOT EXISTS flags (
 target TEXT NOT NULL REFERENCES meals ON DELETE CASCADE,
 reporter TEXT REFERENCES users ON DELETE CASCADE,
 reason TEXT NOT NULL, explanation TEXT NOT NULL, created INTEGER NOT NULL,
 UNIQUE(target,reporter)
);
CREATE TABLE IF NOT EXISTS fixes (
 target TEXT PRIMARY KEY REFERENCES meals ON DELETE CASCADE,
 reasons TEXT NOT NULL, note TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS one_rating ON meals(author,json_extract(content,'$.target'))
 WHERE json_extract(content,'$.kind')='rating';
CREATE INDEX IF NOT EXISTS feedback_target ON meals(json_extract(content,'$.target'),status);
CREATE TRIGGER IF NOT EXISTS remove_feedback AFTER DELETE ON meals
 WHEN json_extract(OLD.content,'$.kind') IS NULL
 BEGIN
 DELETE FROM meals WHERE json_extract(content,'$.target')='community:'||OLD.id;
 END;
