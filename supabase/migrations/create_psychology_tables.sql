-- Create psychology_entries table
CREATE TABLE psychology_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_id TEXT NOT NULL,
  phase TEXT NOT NULL CHECK (phase IN ('entry', 'inTrade', 'exit', 'postExit')),
  type TEXT NOT NULL,
  core_emotion TEXT,
  underlying_emotions TEXT,
  internal_dialogue TEXT,
  typical_signs TEXT,
  appears_when TEXT,
  diagnostic_test TEXT,
  corrective_actions TEXT,
  permission TEXT,
  category TEXT CHECK (category IN ('red', 'amber', 'green', '')),
  custom_fields JSONB DEFAULT '{}'::jsonb,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, phase, entry_id),
  UNIQUE(user_id, phase, type)
);

CREATE TABLE psychology_custom_columns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  phase TEXT NOT NULL CHECK (phase IN ('entry', 'inTrade', 'exit', 'postExit')),
  column_id TEXT NOT NULL,
  column_name TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, phase, column_id)
);

CREATE INDEX idx_psychology_entries_user_phase ON psychology_entries(user_id, phase);
CREATE INDEX idx_psychology_entries_phase ON psychology_entries(phase);
CREATE INDEX idx_psychology_custom_columns_user_phase ON psychology_custom_columns(user_id, phase);

ALTER TABLE psychology_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE psychology_custom_columns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own psychology entries"
ON psychology_entries FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own psychology entries"
ON psychology_entries FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own psychology entries"
ON psychology_entries FOR UPDATE TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own psychology entries"
ON psychology_entries FOR DELETE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can read own custom columns"
ON psychology_custom_columns FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own custom columns"
ON psychology_custom_columns FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own custom columns"
ON psychology_custom_columns FOR UPDATE TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own custom columns"
ON psychology_custom_columns FOR DELETE TO authenticated
USING (auth.uid() = user_id);

CREATE TRIGGER update_psychology_entries_updated_at
BEFORE UPDATE ON psychology_entries
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();
