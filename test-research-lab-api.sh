#!/bin/bash

# Test Research Lab API Endpoint
# This checks if the edge function is deployed with Research Lab routes

API_URL="https://rzqqzuksqkjeyxyblyhm.supabase.co/functions/v1/make-server-40b8c081"

echo "Testing Research Lab API..."
echo ""

# Test health endpoint first
echo "1. Testing health endpoint..."
curl -s "${API_URL}/health" | jq '.'
echo ""

# Test session endpoint (will fail without auth, but should return 401, not 404)
echo "2. Testing Research Lab session endpoint..."
RESPONSE=$(curl -s -w "\nHTTP_STATUS:%{http_code}" "${API_URL}/research-lab/session/2024-01-15")
HTTP_STATUS=$(echo "$RESPONSE" | grep "HTTP_STATUS" | cut -d: -f2)
BODY=$(echo "$RESPONSE" | sed -e 's/HTTP_STATUS\:.*//g')

echo "HTTP Status: $HTTP_STATUS"
echo "Response: $BODY"
echo ""

if [ "$HTTP_STATUS" = "401" ]; then
  echo "✅ Research Lab API is deployed! (401 Unauthorized is expected without auth token)"
elif [ "$HTTP_STATUS" = "404" ]; then
  echo "❌ Research Lab API NOT deployed (404 Not Found - edge function needs redeployment)"
else
  echo "Status: $HTTP_STATUS - Check response above"
fi
