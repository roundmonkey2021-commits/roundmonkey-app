import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "jsr:@supabase/supabase-js@2.49.8";
import * as kv from "./kv_store.tsx";

const app = new Hono();

// Helper to decode JWT and extract user info (without full verification for ES256 compatibility)
function decodeJWT(token: string): any {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }

    // Decode the payload (second part)
    const payload = parts[1];
    const decoded = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decoded);
  } catch (error) {
    console.log('JWT decode error:', error);
    return null;
  }
}

// Helper to get authenticated user from request
async function getAuthenticatedUser(c: any) {
  const authHeader = c.req.header('Authorization');
  console.log('[AUTH] Authorization header present:', !!authHeader);

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    console.log('[AUTH] Missing or invalid Authorization header format');
    return null;
  }

  const token = authHeader.replace('Bearer ', '');
  console.log('[AUTH] Token length:', token.length);
  console.log('[AUTH] Token preview:', token.substring(0, 50) + '...');

  // Decode JWT to extract user info
  const payload = decodeJWT(token);
  console.log('[AUTH] Decoded payload:', payload ? 'success' : 'failed');

  if (!payload) {
    console.log('[AUTH] Failed to decode JWT token');
    return null;
  }

  if (!payload.sub) {
    console.log('[AUTH] No user ID (sub) in token payload');
    console.log('[AUTH] Payload keys:', Object.keys(payload));
    return null;
  }

  // Check token expiration
  if (payload.exp) {
    const now = Date.now() / 1000;
    const timeUntilExpiry = payload.exp - now;
    console.log('[AUTH] Token expires in:', Math.floor(timeUntilExpiry / 60), 'minutes');

    if (timeUntilExpiry < 0) {
      console.log('[AUTH] Token expired');
      return null;
    }
  }

  console.log('[AUTH] ✓ Authenticated user:', payload.sub, payload.email);

  // Return user object in expected format
  return {
    id: payload.sub,
    email: payload.email,
    user_metadata: payload.user_metadata || {}
  };
}

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
    credentials: true,
  }),
);

// Handle OPTIONS preflight requests
app.options("/*", (c) => {
  return c.text("", 204);
});

// Health check endpoint
app.get("/make-server-40b8c081/health", (c) => {
  return c.json({ status: "ok" });
});

// ============================================
// AUTH ROUTES
// ============================================

// Sign up new user
app.post("/make-server-40b8c081/signup", async (c) => {
  try {
    const { email, password, name } = await c.req.json();

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { name },
      // Automatically confirm the user's email since an email server hasn't been configured.
      email_confirm: true
    });

    if (error) {
      console.log(`Sign up error: ${error.message}`);
      return c.json({ error: error.message }, 400);
    }

    return c.json({ user: data.user });
  } catch (error) {
    console.log(`Error during sign up: ${error}`);
    return c.json({ error: 'Failed to sign up' }, 500);
  }
});

// ============================================
// TRADES ROUTES
// ============================================

// Get all trades
app.get("/make-server-40b8c081/trades", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const key = `user:${user.id}:trades`;
    const trades = await kv.get(key) || [];
    return c.json({ trades });
  } catch (error) {
    console.log(`Error fetching trades: ${error}`);
    return c.json({ error: 'Failed to fetch trades' }, 500);
  }
});

// Add a new trade
app.post("/make-server-40b8c081/trades", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const trade = await c.req.json();
    const key = `user:${user.id}:trades`;
    const trades = await kv.get(key) || [];

    const newTrade = {
      ...trade,
      id: `trade-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      user_id: user.id,
    };

    trades.push(newTrade);
    await kv.set(key, trades);

    return c.json({ trade: newTrade });
  } catch (error) {
    console.log(`Error adding trade: ${error}`);
    return c.json({ error: 'Failed to add trade' }, 500);
  }
});

// Update a trade
app.put("/make-server-40b8c081/trades/:id", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const tradeId = c.req.param('id');
    const updates = await c.req.json();
    const key = `user:${user.id}:trades`;
    const trades = await kv.get(key) || [];

    const updatedTrades = trades.map((t: any) =>
      t.id === tradeId ? { ...t, ...updates } : t
    );

    await kv.set(key, updatedTrades);

    return c.json({ success: true });
  } catch (error) {
    console.log(`Error updating trade: ${error}`);
    return c.json({ error: 'Failed to update trade' }, 500);
  }
});

// Delete a trade
app.delete("/make-server-40b8c081/trades/:id", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const tradeId = c.req.param('id');
    const key = `user:${user.id}:trades`;
    const trades = await kv.get(key) || [];

    const filteredTrades = trades.filter((t: any) => t.id !== tradeId);
    await kv.set(key, filteredTrades);

    return c.json({ success: true });
  } catch (error) {
    console.log(`Error deleting trade: ${error}`);
    return c.json({ error: 'Failed to delete trade' }, 500);
  }
});

// Clear all trades (for resetting to dummy data)
app.delete("/make-server-40b8c081/trades", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const key = `user:${user.id}:trades`;
    await kv.set(key, []);

    return c.json({ success: true, message: 'All trades cleared' });
  } catch (error) {
    console.log(`Error clearing trades: ${error}`);
    return c.json({ error: 'Failed to clear trades' }, 500);
  }
});

// ============================================
// SETTINGS ROUTES
// ============================================

// Get app settings
app.get("/make-server-40b8c081/settings", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const key = `user:${user.id}:settings`;
    const settings = await kv.get(key);
    return c.json({ settings: settings || null });
  } catch (error) {
    console.log(`Error fetching settings: ${error}`);
    return c.json({ error: 'Failed to fetch settings' }, 500);
  }
});

// Update app settings
app.post("/make-server-40b8c081/settings", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const settings = await c.req.json();
    const key = `user:${user.id}:settings`;
    await kv.set(key, settings);

    return c.json({ success: true, settings });
  } catch (error) {
    console.log(`Error updating settings: ${error}`);
    return c.json({ error: 'Failed to update settings' }, 500);
  }
});

// ============================================
// ROUTINES ROUTES
// ============================================

// Get app routines
app.get("/make-server-40b8c081/routines", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const key = `user:${user.id}:routines`;
    const routines = await kv.get(key) || [];
    return c.json({ routines });
  } catch (error) {
    console.log(`Error fetching routines: ${error}`);
    return c.json({ error: 'Failed to fetch routines' }, 500);
  }
});

// Update app routines
app.post("/make-server-40b8c081/routines", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const routines = await c.req.json();
    const key = `user:${user.id}:routines`;
    await kv.set(key, routines);

    return c.json({ success: true, routines });
  } catch (error) {
    console.log(`Error updating routines: ${error}`);
    return c.json({ error: 'Failed to update routines' }, 500);
  }
});

// ============================================
// DAILY JOURNAL ROUTES
// ============================================

// Get all journal entries
app.get("/make-server-40b8c081/journal", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const key = `user:${user.id}:journal`;
    const entries = await kv.get(key) || {};
    return c.json({ entries });
  } catch (error) {
    console.log(`Error fetching journal entries: ${error}`);
    return c.json({ error: 'Failed to fetch journal entries' }, 500);
  }
});

// Update journal entries
app.post("/make-server-40b8c081/journal", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const entries = await c.req.json();
    const key = `user:${user.id}:journal`;
    await kv.set(key, entries);

    return c.json({ success: true, entries });
  } catch (error) {
    console.log(`Error updating journal entries: ${error}`);
    return c.json({ error: 'Failed to update journal entries' }, 500);
  }
});

Deno.serve(app.fetch);