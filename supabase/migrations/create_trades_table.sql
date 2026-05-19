-- Create trades table with proper schema
CREATE TABLE trades (
  -- Primary fields
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Core trade data
  timestamp TIMESTAMPTZ NOT NULL,
  symbol TEXT NOT NULL,
  option_type TEXT NOT NULL CHECK (option_type IN ('call', 'put')),
  strike_price NUMERIC NOT NULL,
  expiry_date DATE NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('buy', 'sell')),
  quantity INTEGER NOT NULL,
  entry_premium NUMERIC NOT NULL,
  exit_premium NUMERIC,
  total_invested NUMERIC,

  -- Plan data
  plan_entry_price NUMERIC,
  plan_exit_price NUMERIC,
  plan_stop_loss NUMERIC,
  plan_lot_size INTEGER,
  plan_quantity INTEGER,
  plan_action TEXT CHECK (plan_action IN ('buy', 'sell', NULL)),
  plan_lot_unit_size INTEGER,

  -- Classification
  asset_class TEXT,
  instrument TEXT,
  day TEXT,
  phase TEXT,
  setup TEXT,

  -- Timing
  entry_time TEXT,
  exit_time TEXT,
  exit_date DATE,

  -- Order details
  entry_order_type TEXT CHECK (entry_order_type IN ('limit', 'market', NULL)),
  exit_order_type TEXT CHECK (exit_order_type IN ('limit', 'market', NULL)),

  -- Lot sizing
  lot_size INTEGER,
  lot_unit_size INTEGER,
  allowed_lot_size INTEGER,

  -- Exit details
  exit_reason TEXT,
  early_exit BOOLEAN,

  -- Stop loss tracking
  sl_modified BOOLEAN,
  modified_sl TEXT,
  sl_modification_reason TEXT,
  modified_sl_reason TEXT, -- Legacy field
  is_trailing_sl BOOLEAN,

  -- Price tracking
  symbol_price NUMERIC,

  -- Psychology tracking
  entry_emotions TEXT,
  entry_emotion_notes TEXT,
  in_trade_emotions TEXT,
  in_trade_emotion_notes TEXT,
  exit_emotions TEXT,
  exit_emotion_notes TEXT,
  post_exit_emotions TEXT,
  post_exit_emotion_notes TEXT,

  -- Charts
  symbol_chart TEXT,
  call_chart TEXT,
  put_chart TEXT,

  -- Additional notes
  notes TEXT,
  is_planned BOOLEAN,

  -- Metadata
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index on user_id for performance
CREATE INDEX idx_trades_user_id ON trades(user_id);

-- Create index on timestamp for sorting
CREATE INDEX idx_trades_timestamp ON trades(timestamp DESC);

-- Create index for filtering by symbol
CREATE INDEX idx_trades_symbol ON trades(symbol);

-- Enable Row Level Security
ALTER TABLE trades ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can only read their own trades
CREATE POLICY "Users can read own trades"
ON trades
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- RLS Policy: Users can only insert their own trades
CREATE POLICY "Users can insert own trades"
ON trades
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- RLS Policy: Users can only update their own trades
CREATE POLICY "Users can update own trades"
ON trades
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- RLS Policy: Users can only delete their own trades
CREATE POLICY "Users can delete own trades"
ON trades
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Create trigger to auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_trades_updated_at
BEFORE UPDATE ON trades
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();
