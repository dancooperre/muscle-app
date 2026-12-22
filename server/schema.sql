-- One row per phone. It goes away by itself two weeks after the app was last opened.
CREATE TABLE IF NOT EXISTS phones (
  id TEXT PRIMARY KEY,        -- a hash of the push address
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  items TEXT NOT NULL,        -- [{ id, at, text }], text with empty places such as {name}
  next_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS phones_next ON phones (next_at);
