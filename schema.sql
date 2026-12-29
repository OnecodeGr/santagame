CREATE TABLE IF NOT EXISTS scores (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id     TEXT    NOT NULL UNIQUE,
  player_id  TEXT    NOT NULL,
  name       TEXT    NOT NULL,
  score      INTEGER NOT NULL,
  level      INTEGER NOT NULL,
  season     TEXT    NOT NULL,
  ip_hash    TEXT,
  created_at INTEGER NOT NULL,
  flag       TEXT    -- set when the run looked automated: it goes on the bots board
);
-- Existing databases: ALTER TABLE scores ADD COLUMN flag TEXT;

CREATE INDEX IF NOT EXISTS idx_scores_season_score ON scores (season, score DESC);
CREATE INDEX IF NOT EXISTS idx_scores_season_player ON scores (season, player_id);
CREATE INDEX IF NOT EXISTS idx_scores_ip_time ON scores (ip_hash, created_at);

-- Players who finished all 18 levels in one ranked run ("Legend of the Shift").
-- Unlocks the Endless Night mode and the gold share card.
CREATE TABLE IF NOT EXISTS legends (
  player_id  TEXT    PRIMARY KEY,
  created_at INTEGER NOT NULL,
  source     TEXT    NOT NULL
);

-- Players whose runs are all automated (bots, LLM agents). Their scores stay in `scores`
-- but are left out of the normal leaderboards and shown on the bots board instead.
CREATE TABLE IF NOT EXISTS bots (
  player_id  TEXT    PRIMARY KEY,
  created_at INTEGER NOT NULL,
  note       TEXT
);
