-- Debug script to check psychology_entries table for Exit and Post-Exit emotions
-- Run this in Supabase SQL Editor

-- Check total count by phase
SELECT
  phase,
  COUNT(*) as entry_count,
  string_agg(DISTINCT type, ', ' ORDER BY type) as emotion_types
FROM psychology_entries
GROUP BY phase
ORDER BY
  CASE phase
    WHEN 'entry' THEN 1
    WHEN 'inTrade' THEN 2
    WHEN 'exit' THEN 3
    WHEN 'postExit' THEN 4
  END;

-- Check if Exit emotions exist
SELECT COUNT(*) as exit_count FROM psychology_entries WHERE phase = 'exit';

-- Check if Post-Exit emotions exist
SELECT COUNT(*) as postexit_count FROM psychology_entries WHERE phase = 'postExit';

-- Show all Exit emotions
SELECT entry_id, type, permission, category
FROM psychology_entries
WHERE phase = 'exit'
ORDER BY display_order;

-- Show all Post-Exit emotions
SELECT entry_id, type, permission, category
FROM psychology_entries
WHERE phase = 'postExit'
ORDER BY display_order;
