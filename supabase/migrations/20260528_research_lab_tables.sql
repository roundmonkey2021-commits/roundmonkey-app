-- Research Lab Tables Migration
-- Creates tables for market sessions, observations, and charts

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- MARKET SESSIONS TABLE
-- ============================================
-- Represents one trading day / replay session
CREATE TABLE market_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_date DATE NOT NULL,
  market TEXT DEFAULT 'Nifty',
  session_title TEXT,
  session_notes TEXT,
  worth_revisiting BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, session_date)
);

-- Index for faster queries
CREATE INDEX idx_market_sessions_user_date ON market_sessions(user_id, session_date DESC);

-- ============================================
-- SESSION CONTEXT CHARTS TABLE
-- ============================================
-- Stores session-level charts (GIFT Nifty, Nifty 50, HTF context)
CREATE TABLE session_context_charts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES market_sessions(id) ON DELETE CASCADE,
  chart_type TEXT NOT NULL, -- 'nifty_50', 'gift_nifty', 'htf_context'
  image_url TEXT NOT NULL,
  notes TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for faster queries
CREATE INDEX idx_session_context_charts_session ON session_context_charts(session_id, sort_order);

-- ============================================
-- TRADE OBSERVATIONS TABLE
-- ============================================
-- Main replay timeline table
CREATE TABLE trade_observations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES market_sessions(id) ON DELETE CASCADE,
 trade_time TIME NOT NULL, -- Stored as "09:45 AM" for display
  display_order INTEGER DEFAULT 0,
  timeframe TEXT, -- '5m', '15m', '1h'
  direction TEXT, -- 'Bullish', 'Bearish'
  market_basis TEXT, -- 'GIFT Nifty', 'Nifty 50', etc.
  instrument TEXT, -- '43500 CE', '43400 PE'
  trade_type TEXT, -- 'Executed', 'Observed Only', 'Missed', 'Avoided', 'Hypothetical'
  confidence TEXT, -- 'High', 'Medium', 'Low'
  setup_tag TEXT, -- Optional organic setup tagging
  worth_revisiting BOOLEAN DEFAULT FALSE,
  observation TEXT,
  why_it_mattered TEXT,
  execution_thought TEXT,
  what_happened TEXT,
  lesson TEXT,
  outcome_type TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for faster queries and chronological sorting
CREATE INDEX idx_trade_observations_session ON trade_observations(session_id);
CREATE INDEX idx_trade_observations_time ON trade_observations(session_id, trade_time, display_order);

-- ============================================
-- TRADE OBSERVATION CHARTS TABLE
-- ============================================
-- Stores multiple charts per observation
CREATE TABLE trade_observation_charts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  trade_observation_id UUID NOT NULL REFERENCES trade_observations(id) ON DELETE CASCADE,
  chart_type TEXT NOT NULL, -- 'CE Chart', 'PE Chart', 'Entry Chart', 'Exit Chart', etc.
  image_url TEXT NOT NULL,
  notes TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for faster queries
CREATE INDEX idx_trade_observation_charts_observation ON trade_observation_charts(trade_observation_id, sort_order);

-- ============================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================

-- Enable RLS on all tables
ALTER TABLE market_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_context_charts ENABLE ROW LEVEL SECURITY;
ALTER TABLE trade_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE trade_observation_charts ENABLE ROW LEVEL SECURITY;

-- Market Sessions Policies
CREATE POLICY "Users can view their own sessions"
  ON market_sessions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own sessions"
  ON market_sessions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own sessions"
  ON market_sessions FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own sessions"
  ON market_sessions FOR DELETE
  USING (auth.uid() = user_id);

-- Session Context Charts Policies
CREATE POLICY "Users can view charts for their sessions"
  ON session_context_charts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM market_sessions
      WHERE market_sessions.id = session_context_charts.session_id
      AND market_sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert charts for their sessions"
  ON session_context_charts FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM market_sessions
      WHERE market_sessions.id = session_context_charts.session_id
      AND market_sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update charts for their sessions"
  ON session_context_charts FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM market_sessions
      WHERE market_sessions.id = session_context_charts.session_id
      AND market_sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete charts for their sessions"
  ON session_context_charts FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM market_sessions
      WHERE market_sessions.id = session_context_charts.session_id
      AND market_sessions.user_id = auth.uid()
    )
  );

-- Trade Observations Policies
CREATE POLICY "Users can view observations for their sessions"
  ON trade_observations FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM market_sessions
      WHERE market_sessions.id = trade_observations.session_id
      AND market_sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert observations for their sessions"
  ON trade_observations FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM market_sessions
      WHERE market_sessions.id = trade_observations.session_id
      AND market_sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update observations for their sessions"
  ON trade_observations FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM market_sessions
      WHERE market_sessions.id = trade_observations.session_id
      AND market_sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete observations for their sessions"
  ON trade_observations FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM market_sessions
      WHERE market_sessions.id = trade_observations.session_id
      AND market_sessions.user_id = auth.uid()
    )
  );

-- Trade Observation Charts Policies
CREATE POLICY "Users can view charts for their observations"
  ON trade_observation_charts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM trade_observations
      JOIN market_sessions ON market_sessions.id = trade_observations.session_id
      WHERE trade_observations.id = trade_observation_charts.trade_observation_id
      AND market_sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert charts for their observations"
  ON trade_observation_charts FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM trade_observations
      JOIN market_sessions ON market_sessions.id = trade_observations.session_id
      WHERE trade_observations.id = trade_observation_charts.trade_observation_id
      AND market_sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update charts for their observations"
  ON trade_observation_charts FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM trade_observations
      JOIN market_sessions ON market_sessions.id = trade_observations.session_id
      WHERE trade_observations.id = trade_observation_charts.trade_observation_id
      AND market_sessions.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete charts for their observations"
  ON trade_observation_charts FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM trade_observations
      JOIN market_sessions ON market_sessions.id = trade_observations.session_id
      WHERE trade_observations.id = trade_observation_charts.trade_observation_id
      AND market_sessions.user_id = auth.uid()
    )
  );

-- ============================================
-- UPDATED_AT TRIGGER
-- ============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for market_sessions
CREATE TRIGGER update_market_sessions_updated_at
  BEFORE UPDATE ON market_sessions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Trigger for trade_observations
CREATE TRIGGER update_trade_observations_updated_at
  BEFORE UPDATE ON trade_observations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
