-- TradeRadar: persistencia de señales en Neon (PostgreSQL)
CREATE TABLE IF NOT EXISTS signals (
  id               BIGSERIAL PRIMARY KEY,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  symbol           TEXT        NOT NULL,
  exchange         TEXT        NOT NULL,
  timeframe        TEXT        NOT NULL,
  candle_time      TIMESTAMPTZ NOT NULL,
  signal_detected  BOOLEAN     NOT NULL,
  signal_type      TEXT,
  direction_bias   TEXT,
  probability_tier TEXT,
  confidence_score NUMERIC(4,3),
  regime           TEXT,
  atr_pct          NUMERIC(8,4),
  volume_ratio     NUMERIC(8,3),
  rag_rule         TEXT,
  payload          JSONB       NOT NULL,
  notified_at      TIMESTAMPTZ,
  latency_ms       INTEGER,
  UNIQUE (symbol, exchange, timeframe, candle_time)
);
CREATE INDEX IF NOT EXISTS signals_created_idx ON signals (created_at DESC);
CREATE INDEX IF NOT EXISTS signals_detected_idx ON signals (signal_detected, created_at DESC);
