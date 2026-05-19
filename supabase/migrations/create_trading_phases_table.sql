-- Create trading_phases table
CREATE TABLE trading_phases (
  -- Database primary key
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Business identifier (e.g., "IN-NF-OP-LV-001")
  phase_id TEXT NOT NULL,

  -- Core classification fields
  asset_class TEXT NOT NULL,
  symbol TEXT NOT NULL,
  instrument TEXT NOT NULL,
  phase_type TEXT NOT NULL,
  phase_number INTEGER NOT NULL DEFAULT 1,

  -- Capital fields
  starting_capital NUMERIC NOT NULL,
  ending_capital NUMERIC,

  -- Risk management fields
  max_lot_size INTEGER NOT NULL DEFAULT 1,
  per_trade_loss_points NUMERIC NOT NULL DEFAULT 0,
  per_trade_loss_rupees NUMERIC NOT NULL DEFAULT 0,
  max_daily_loss NUMERIC NOT NULL DEFAULT 0,

  -- Date fields
  start_date DATE,
  end_date DATE,

  -- Metadata
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Ensure unique phase_id per user (not globally)
  UNIQUE(user_id, phase_id)
);

-- Indexes
CREATE INDEX idx_trading_phases_user_id ON trading_phases(user_id);
CREATE INDEX idx_trading_phases_phase_id ON trading_phases(phase_id);
CREATE INDEX idx_trading_phases_symbol ON trading_phases(symbol);
CREATE INDEX idx_trading_phases_phase_type ON trading_phases(phase_type);

-- RLS Policies
ALTER TABLE trading_phases ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own phases"
ON trading_phases FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own phases"
ON trading_phases FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own phases"
ON trading_phases FOR UPDATE TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own phases"
ON trading_phases FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- Auto-update trigger
CREATE TRIGGER update_trading_phases_updated_at
BEFORE UPDATE ON trading_phases
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();
