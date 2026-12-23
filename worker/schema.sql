-- Flight helper database (Cloudflare D1). Same columns as the sheet tabs, so the board reads both the same way.
-- Price tables are append only: rows are never edited or deleted. A fix is a new row.
-- Safe to run again: it only creates what is missing.
CREATE TABLE IF NOT EXISTS flight_master (
  route_id TEXT PRIMARY KEY, from_ap TEXT, to_ap TEXT, cabins TEXT, track TEXT DEFAULT 'Yes', added_at TEXT, notes TEXT
);
CREATE TABLE IF NOT EXISTS flight_quotes (
  quote_id TEXT PRIMARY KEY, observed_at TEXT, source TEXT, route_id TEXT, depart_date TEXT, cabin TEXT, airline TEXT,
  flight_numbers TEXT, stops INTEGER, duration_min INTEGER, depart_time TEXT, arrive_time TEXT, cash_usd REAL,
  currency TEXT, price_level TEXT, booking_url TEXT, status TEXT, notes TEXT, run_id TEXT, collector TEXT,
  trip_type TEXT, return_date TEXT
);
CREATE INDEX IF NOT EXISTS quotes_route ON flight_quotes (route_id, observed_at);
CREATE TABLE IF NOT EXISTS flight_insights (
  observed_at TEXT, route_id TEXT, depart_date TEXT, cabin TEXT, lowest_price REAL, price_level TEXT,
  typical_low REAL, typical_high REAL, run_id TEXT, trip_type TEXT, return_date TEXT,
  UNIQUE (run_id, route_id, depart_date, cabin, trip_type, return_date)
);
CREATE INDEX IF NOT EXISTS insights_route ON flight_insights (route_id, observed_at);
CREATE TABLE IF NOT EXISTS flight_price_history (
  observed_at TEXT, route_id TEXT, depart_date TEXT, cabin TEXT, price_date TEXT, price_usd REAL, run_id TEXT,
  trip_type TEXT, return_date TEXT,
  UNIQUE (run_id, route_id, depart_date, cabin, price_date, trip_type, return_date)
);
CREATE INDEX IF NOT EXISTS history_route_day ON flight_price_history (route_id, depart_date);
-- Checks asked for from the board (or the weekly timer). status: pending, running, done, error.
CREATE TABLE IF NOT EXISTS flight_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT, requested_at TEXT, requested_iso TEXT, route_id TEXT, depart_date TEXT,
  return_date TEXT DEFAULT '', trips TEXT, cabins TEXT, travelers INTEGER, searches INTEGER, status TEXT, progress TEXT,
  notes TEXT, depart_times TEXT DEFAULT 'any', done_steps INTEGER DEFAULT 0, prices INTEGER DEFAULT 0, run_id TEXT,
  pac_day TEXT, source TEXT, updated_at INTEGER
);
CREATE INDEX IF NOT EXISTS requests_day ON flight_requests (pac_day);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
