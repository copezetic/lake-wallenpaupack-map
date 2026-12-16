-- Aggregate counters only. No tracking IDs or subscriber data in growth.
CREATE TABLE IF NOT EXISTS growth (
  day TEXT NOT NULL, source TEXT NOT NULL, action TEXT NOT NULL, n INTEGER NOT NULL,
  PRIMARY KEY(day, source, action)
);
CREATE TABLE IF NOT EXISTS weekly_list (
  email TEXT PRIMARY KEY COLLATE NOCASE, token TEXT UNIQUE NOT NULL,
  joined TEXT NOT NULL, source TEXT NOT NULL, consent TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS signup_limits (
  day TEXT NOT NULL, bucket TEXT NOT NULL, n INTEGER NOT NULL,
  PRIMARY KEY(day,bucket)
);
