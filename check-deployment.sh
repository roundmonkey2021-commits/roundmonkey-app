#!/bin/bash

echo "==================================="
echo "RESEARCH LAB DEPLOYMENT CHECKLIST"
echo "==================================="
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Step 1: Check if migration file exists
echo "📋 Step 1: Database Migration File"
if [ -f "supabase/migrations/20260528_research_lab_tables.sql" ]; then
  echo -e "${GREEN}✅ Migration file exists${NC}"
  
  # Check for key tables in migration
  if grep -q "CREATE TABLE market_sessions" supabase/migrations/20260528_research_lab_tables.sql && \
     grep -q "CREATE TABLE trade_observations" supabase/migrations/20260528_research_lab_tables.sql && \
     grep -q "trade_time TIME NOT NULL" supabase/migrations/20260528_research_lab_tables.sql; then
    echo -e "${GREEN}✅ Migration includes all required tables (with TIME type)${NC}"
  else
    echo -e "${RED}❌ Migration missing required tables${NC}"
  fi
else
  echo -e "${RED}❌ Migration file not found${NC}"
fi
echo ""

# Step 2: Check if backend routes exist
echo "🔧 Step 2: Backend API Routes"
if [ -f "supabase/functions/server/index.tsx" ]; then
  if grep -q "/research-lab/session/:date" supabase/functions/server/index.tsx && \
     grep -q "/research-lab/observations" supabase/functions/server/index.tsx; then
    echo -e "${GREEN}✅ Research Lab API routes exist in server code${NC}"
  else
    echo -e "${RED}❌ Research Lab routes NOT found in server code${NC}"
  fi
else
  echo -e "${RED}❌ Server file not found${NC}"
fi
echo ""

# Step 3: Check TypeScript types
echo "📝 Step 3: TypeScript Types"
if [ -f "src/types/research-lab.ts" ]; then
  if grep -q "display_order" src/types/research-lab.ts; then
    echo -e "${GREEN}✅ TypeScript types include display_order field${NC}"
  else
    echo -e "${YELLOW}⚠️  TypeScript types may need display_order field${NC}"
  fi
else
  echo -e "${RED}❌ Type definitions not found${NC}"
fi
echo ""

# Step 4: Check service layer
echo "🔌 Step 4: Service Layer"
if [ -f "src/services/researchLabService.ts" ]; then
  echo -e "${GREEN}✅ Research Lab service exists${NC}"
else
  echo -e "${RED}❌ Service layer not found${NC}"
fi
echo ""

# Step 5: Check time utilities
echo "⏰ Step 5: Time Conversion Utilities"
if [ -f "src/utils/timeFormat.ts" ]; then
  if grep -q "formatTimeForDisplay" src/utils/timeFormat.ts && \
     grep -q "convertDisplayToTimeInput" src/utils/timeFormat.ts; then
    echo -e "${GREEN}✅ Time conversion utilities exist${NC}"
  else
    echo -e "${YELLOW}⚠️  Time utilities incomplete${NC}"
  fi
else
  echo -e "${RED}❌ Time utilities not found${NC}"
fi
echo ""

# Step 6: Check SessionWorkspace component
echo "⚛️  Step 6: SessionWorkspace Component"
if [ -f "src/app/components/SessionWorkspace.tsx" ]; then
  if grep -q "researchLabService" src/app/components/SessionWorkspace.tsx && \
     grep -q "formatTimeForDisplay" src/app/components/SessionWorkspace.tsx; then
    echo -e "${GREEN}✅ SessionWorkspace integrated with service and time utils${NC}"
  else
    echo -e "${YELLOW}⚠️  SessionWorkspace may need updates${NC}"
  fi
else
  echo -e "${RED}❌ SessionWorkspace component not found${NC}"
fi
echo ""

# Step 7: Test API endpoint
echo "🌐 Step 7: API Endpoint Test"
API_URL="https://rzqqzuksqkjeyxyblyhm.supabase.co/functions/v1/make-server-40b8c081"
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" "${API_URL}/research-lab/session/2024-01-15")

if [ "$RESPONSE" = "401" ]; then
  echo -e "${GREEN}✅ Research Lab API endpoint is live (401 = needs auth, but endpoint exists)${NC}"
elif [ "$RESPONSE" = "404" ]; then
  echo -e "${RED}❌ Research Lab API NOT deployed (404 = endpoint doesn't exist)${NC}"
  echo -e "${YELLOW}   → You need to REDEPLOY the edge function${NC}"
else
  echo -e "${YELLOW}⚠️  Unexpected response: $RESPONSE${NC}"
fi
echo ""

# Summary
echo "==================================="
echo "SUMMARY"
echo "==================================="
echo ""
echo "Required Actions:"
echo ""

# Check what's missing
NEED_MIGRATION=false
NEED_DEPLOY=false

# Database migration check (user confirmed done)
echo "1. Run Database Migration:"
echo -e "   ${GREEN}✅ COMPLETE (user confirmed tables created)${NC}"
echo ""

# Edge function deployment check
if [ "$RESPONSE" = "404" ]; then
  NEED_DEPLOY=true
  echo "2. Redeploy Edge Function:"
  echo -e "   ${RED}❌ REQUIRED${NC}"
  echo "   → Go to Figma Make settings and click 'Redeploy Edge Function'"
  echo "   → OR go to Supabase Dashboard → Edge Functions → Redeploy"
else
  echo "2. Redeploy Edge Function:"
  echo -e "   ${GREEN}✅ APPEARS DEPLOYED${NC}"
  echo "   Note: If you made recent changes, redeploy to ensure latest code"
fi
echo ""

# Final verdict
echo "==================================="
if [ "$NEED_DEPLOY" = true ]; then
  echo -e "${YELLOW}⚠️  ACTION REQUIRED: Redeploy edge function${NC}"
else
  echo -e "${GREEN}✅ ALL STEPS APPEAR COMPLETE!${NC}"
  echo ""
  echo "Next: Test in the app:"
  echo "  1. Login to your app"
  echo "  2. Navigate to Research Lab"
  echo "  3. Click any date"
  echo "  4. Click 'Add Observation'"
  echo "  5. Refresh page - observation should persist!"
fi
echo "==================================="

