CREATE TABLE IF NOT EXISTS scores (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id     TEXT    NOT NULL UNIQUE,
  player_id  TEXT    NOT NULL,
  name       TEXT    NOT NULL,
  score      INTEGER NOT NULL,
  level      INTEGER NOT NULL,
  season     TEXT    NOT NULL,
  ip_hash    TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scores_season_score ON scores (season, score DESC);
CREATE INDEX IF NOT EXISTS idx_scores_season_player ON scores (season, player_id);
CREATE INDEX IF NOT EXISTS idx_scores_ip_time ON scores (ip_hash, created_at);
