import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "jsr:@supabase/supabase-js@2.49.8";
import * as kv from "./kv_store.tsx";

const app = new Hono();

// Helper to get authenticated user from request using Supabase auth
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

  // Use Supabase client to verify the token (supports ES256)
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    {
      global: {
        headers: {
          Authorization: authHeader
        }
      }
    }
  );

  try {
    // Verify token by getting user
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error) {
      console.log('[AUTH] Token verification error:', error.message);
      return null;
    }

    if (!user) {
      console.log('[AUTH] No user found for token');
      return null;
    }

    console.log('[AUTH] ✓ Authenticated user:', user.id, user.email);

    // Return user object in expected format
    return {
      id: user.id,
      email: user.email || '',
      user_metadata: user.user_metadata || {}
    };
  } catch (error) {
    console.log('[AUTH] Exception during token verification:', error);
    return null;
  }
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

// ============================================
// RESEARCH LAB ROUTES
// ============================================

// Helper to create Supabase client with user auth
function createAuthClient(authToken: string) {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    {
      global: {
        headers: {
          Authorization: `Bearer ${authToken}`
        }
      }
    }
  );
}

// Get or create market session for a date
app.get("/make-server-40b8c081/research-lab/session/:date", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const sessionDate = c.req.param('date');
    const authToken = c.req.header('Authorization')?.replace('Bearer ', '') || '';
    const supabase = createAuthClient(authToken);

    // Try to get existing session
    let { data: session, error: sessionError } = await supabase
      .from('market_sessions')
      .select('*')
      .eq('user_id', user.id)
      .eq('session_date', sessionDate)
      .single();

    // If no session exists, create one
    if (sessionError && sessionError.code === 'PGRST116') {
      const { data: newSession, error: createError } = await supabase
        .from('market_sessions')
        .insert({
          user_id: user.id,
          session_date: sessionDate,
          market: 'Nifty',
          worth_revisiting: false
        })
        .select()
        .single();

      if (createError) {
        console.log(`Error creating session: ${createError.message}`);
        return c.json({ error: 'Failed to create session' }, 500);
      }

      session = newSession;
    } else if (sessionError) {
      console.log(`Error fetching session: ${sessionError.message}`);
      return c.json({ error: 'Failed to fetch session' }, 500);
    }

    // Get context charts
    const { data: contextCharts, error: chartsError } = await supabase
      .from('session_context_charts')
      .select('*')
      .eq('session_id', session.id)
      .order('sort_order');

    // Get observations with their charts
    const { data: observations, error: obsError } = await supabase
      .from('trade_observations')
      .select(`
        *,
        charts:trade_observation_charts(*)
      `)
      .eq('session_id', session.id)
      .order('trade_time')
      .order('display_order');

    if (obsError) {
      console.log(`Error fetching observations: ${obsError.message}`);
    }

    return c.json({
      session,
      context_charts: contextCharts || [],
      observations: observations || []
    });
  } catch (error) {
    console.log(`Error in session endpoint: ${error}`);
    return c.json({ error: 'Failed to fetch session data' }, 500);
  }
});

// Create new observation
app.post("/make-server-40b8c081/research-lab/observations", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const observationData = await c.req.json();
    const authToken = c.req.header('Authorization')?.replace('Bearer ', '') || '';
    const supabase = createAuthClient(authToken);

    const { data: observation, error } = await supabase
      .from('trade_observations')
      .insert(observationData)
      .select()
      .single();

    if (error) {
      console.log(`Error creating observation: ${error.message}`);
      return c.json({ error: 'Failed to create observation' }, 500);
    }

    return c.json({ observation });
  } catch (error) {
    console.log(`Error in create observation: ${error}`);
    return c.json({ error: 'Failed to create observation' }, 500);
  }
});

// Update observation
app.put("/make-server-40b8c081/research-lab/observations/:id", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const observationId = c.req.param('id');
    const updates = await c.req.json();
    const authToken = c.req.header('Authorization')?.replace('Bearer ', '') || '';
    const supabase = createAuthClient(authToken);

    const { data: observation, error } = await supabase
      .from('trade_observations')
      .update(updates)
      .eq('id', observationId)
      .select()
      .single();

    if (error) {
      console.log(`Error updating observation: ${error.message}`);
      return c.json({ error: 'Failed to update observation' }, 500);
    }

    return c.json({ observation });
  } catch (error) {
    console.log(`Error in update observation: ${error}`);
    return c.json({ error: 'Failed to update observation' }, 500);
  }
});

// Delete observation
app.delete("/make-server-40b8c081/research-lab/observations/:id", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const observationId = c.req.param('id');
    const authToken = c.req.header('Authorization')?.replace('Bearer ', '') || '';
    const supabase = createAuthClient(authToken);

    const { error } = await supabase
      .from('trade_observations')
      .delete()
      .eq('id', observationId);

    if (error) {
      console.log(`Error deleting observation: ${error.message}`);
      return c.json({ error: 'Failed to delete observation' }, 500);
    }

    return c.json({ success: true });
  } catch (error) {
    console.log(`Error in delete observation: ${error}`);
    return c.json({ error: 'Failed to delete observation' }, 500);
  }
});

// Add chart to observation
app.post("/make-server-40b8c081/research-lab/observation-charts", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const chartData = await c.req.json();
    const authToken = c.req.header('Authorization')?.replace('Bearer ', '') || '';
    const supabase = createAuthClient(authToken);

    const { data: chart, error } = await supabase
      .from('trade_observation_charts')
      .insert(chartData)
      .select()
      .single();

    if (error) {
      console.log(`Error creating chart: ${error.message}`);
      return c.json({ error: 'Failed to create chart' }, 500);
    }

    return c.json({ chart });
  } catch (error) {
    console.log(`Error in create chart: ${error}`);
    return c.json({ error: 'Failed to create chart' }, 500);
  }
});

// Delete observation chart
app.delete("/make-server-40b8c081/research-lab/observation-charts/:id", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const chartId = c.req.param('id');
    const authToken = c.req.header('Authorization')?.replace('Bearer ', '') || '';
    const supabase = createAuthClient(authToken);

    const { error } = await supabase
      .from('trade_observation_charts')
      .delete()
      .eq('id', chartId);

    if (error) {
      console.log(`Error deleting chart: ${error.message}`);
      return c.json({ error: 'Failed to delete chart' }, 500);
    }

    return c.json({ success: true });
  } catch (error) {
    console.log(`Error in delete chart: ${error}`);
    return c.json({ error: 'Failed to delete chart' }, 500);
  }
});

// Add session context chart
app.post("/make-server-40b8c081/research-lab/session-context-charts", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const chartData = await c.req.json();
    const authToken = c.req.header('Authorization')?.replace('Bearer ', '') || '';
    const supabase = createAuthClient(authToken);

    const { data: chart, error } = await supabase
      .from('session_context_charts')
      .insert(chartData)
      .select()
      .single();

    if (error) {
      console.log(`Error creating context chart: ${error.message}`);
      return c.json({ error: 'Failed to create context chart' }, 500);
    }

    return c.json({ chart });
  } catch (error) {
    console.log(`Error in create context chart: ${error}`);
    return c.json({ error: 'Failed to create context chart' }, 500);
  }
});

// Delete session context chart
app.delete("/make-server-40b8c081/research-lab/session-context-charts/:id", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const chartId = c.req.param('id');
    const authToken = c.req.header('Authorization')?.replace('Bearer ', '') || '';
    const supabase = createAuthClient(authToken);

    const { error } = await supabase
      .from('session_context_charts')
      .delete()
      .eq('id', chartId);

    if (error) {
      console.log(`Error deleting context chart: ${error.message}`);
      return c.json({ error: 'Failed to delete context chart' }, 500);
    }

    return c.json({ success: true });
  } catch (error) {
    console.log(`Error in delete context chart: ${error}`);
    return c.json({ error: 'Failed to delete context chart' }, 500);
  }
});

// Update session notes
app.put("/make-server-40b8c081/research-lab/session/:id", async (c) => {
  try {
    const user = await getAuthenticatedUser(c);
    if (!user) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const sessionId = c.req.param('id');
    const updates = await c.req.json();
    const authToken = c.req.header('Authorization')?.replace('Bearer ', '') || '';
    const supabase = createAuthClient(authToken);

    const { data: session, error } = await supabase
      .from('market_sessions')
      .update(updates)
      .eq('id', sessionId)
      .select()
      .single();

    if (error) {
      console.log(`Error updating session: ${error.message}`);
      return c.json({ error: 'Failed to update session' }, 500);
    }

    return c.json({ session });
  } catch (error) {
    console.log(`Error in update session: ${error}`);
    return c.json({ error: 'Failed to update session' }, 500);
  }
});

Deno.serve(app.fetch);