import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenAI, Type, Schema } from "@google/genai";

const PROJECT_ID = "rzqqzuksqkjeyxyblyhm";
const SUPABASE_URL = `https://${PROJECT_ID}.supabase.co`;

type Period = "7d" | "30d" | "90d" | "ytd" | "all";

function getStartDate(period: Period): string | null {
  const now = new Date();
  if (period === "all") return null;
  if (period === "ytd") return `${now.getFullYear()}-01-01`;
  const days = period === "7d" ? 7 : period === "30d" ? 30 : 90;
  const d = new Date(now);
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function calcNetPnl(t: any): number {
  const entry = Number(t.entry_premium || 0);
  const exit = Number(t.exit_premium || 0);
  const qty = Number(t.quantity || 0);
  const charges = Number(t.charges || 0);
  const isShort = (t.action || "").toUpperCase() === "SELL";
  const gross = isShort ? (entry - exit) * qty : (exit - entry) * qty;
  return Number((gross - charges).toFixed(2));
}

const reportSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    trader_archetype: {
      type: Type.STRING,
      description: "A sharp 3-5 word label summarizing the trader's dominant behavioral pattern in this window.",
    },
    executive_summary: {
      type: Type.STRING,
      description: "2-3 direct sentences telling the trader the biggest truth revealed across their journal and trades.",
    },
    blind_spots: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          evidence: { type: Type.STRING, description: "Cite specific dates, journal quotes/themes, and trade outcomes." },
          impact: { type: Type.STRING, description: "How this pattern hurts P&L, discipline, or execution." },
        },
        required: ["title", "evidence", "impact"],
      },
    },
    a_game_triggers: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          evidence: { type: Type.STRING, description: "Specific pre-market routines, moods, or setups on best days." },
          why_it_works: { type: Type.STRING },
        },
        required: ["title", "evidence", "why_it_works"],
      },
    },
    say_vs_do_gaps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stated_intention: { type: Type.STRING, description: "What the trader wrote in pre-market or reflection notes." },
          actual_behavior: { type: Type.STRING, description: "What actually happened in trade execution/SL/planning." },
          date_example: { type: Type.STRING },
        },
        required: ["stated_intention", "actual_behavior", "date_example"],
      },
    },
    actionable_rules: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          rule: { type: Type.STRING, description: "Concrete, binary rule the trader can apply tomorrow." },
          trigger_condition: { type: Type.STRING, description: "When to apply this rule." },
          expected_benefit: { type: Type.STRING },
        },
        required: ["rule", "trigger_condition", "expected_benefit"],
      },
    },
  },
  required: [
    "trader_archetype",
    "executive_summary",
    "blind_spots",
    "a_game_triggers",
    "say_vs_do_gaps",
    "actionable_rules",
  ],
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { user_id, period = "30d" } = req.body as { user_id?: string; period?: Period };
    if (!user_id) {
      return res.status(400).json({ error: "Missing user_id" });
    }

    const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
    const geminiKey = (process.env.GEMINI_API_KEY || "").trim();

    if (!serviceKey) {
      return res.status(500).json({ error: "Missing SUPABASE_SERVICE_ROLE_KEY in Vercel Environment Variables." });
    }
    if (!geminiKey) {
      return res.status(500).json({ error: "Missing GEMINI_API_KEY in Vercel Environment Variables." });
    }

    const supabase = createClient(SUPABASE_URL, serviceKey);
    const ai = new GoogleGenAI({ apiKey: geminiKey });

    const startDate = getStartDate(period);

    let daysQuery = supabase
      .from("daily_journal_days")
      .select("id, journal_date, day_summary")
      .eq("user_id", user_id)
      .order("journal_date", { ascending: true });
    if (startDate) daysQuery = daysQuery.gte("journal_date", startDate);

    const entriesQuery = supabase
      .from("daily_journal_entries")
      .select("id, day_id, entry_time, title, content, created_at")
      .eq("user_id", user_id)
      .order("entry_time", { ascending: true });

    let tradesQuery = supabase
      .from("trades")
      .select(
        "id, timestamp, symbol, option_type, strike_price, action, quantity, entry_premium, exit_premium, charges, setup, entry_time, exit_time, exit_reason, early_exit, sl_modified, sl_modification_reason, modified_sl_reason, is_trailing_sl, entry_emotions, entry_emotion_notes, in_trade_emotions, in_trade_emotion_notes, exit_emotions, exit_emotion_notes, post_exit_emotions, post_exit_emotion_notes, notes, is_planned, tradeBasedOn"
      )
      .eq("user_id", user_id)
      .order("timestamp", { ascending: true });
    if (startDate) tradesQuery = tradesQuery.gte("timestamp", `${startDate}T00:00:00+05:30`);

    const [{ data: days, error: dErr }, { data: entries, error: eErr }, { data: trades, error: tErr }] =
      await Promise.all([daysQuery, entriesQuery, tradesQuery]);

    if (dErr || eErr || tErr) {
      return res.status(500).json({
        error: `[${SUPABASE_URL}] ${dErr?.message || eErr?.message || tErr?.message}`,
      });
    }

    const dayIdToDate = new Map<string, { date: string; summary: string | null }>();
    (days || []).forEach((d) => dayIdToDate.set(d.id, { date: d.journal_date, summary: d.day_summary }));

    const filteredEntries = (entries || []).filter((e) => dayIdToDate.has(e.day_id));

    if (filteredEntries.length === 0 && (trades || []).length === 0) {
      return res.status(400).json({ error: "Not enough journal entries or trades in this period to analyze." });
    }

    const timelineByDate: Record<string, { summary?: string | null; journal: any[]; trades: any[] }> = {};

    (days || []).forEach((d) => {
      timelineByDate[d.journal_date] = { summary: d.day_summary, journal: [], trades: [] };
    });

    filteredEntries.forEach((e) => {
      const meta = dayIdToDate.get(e.day_id)!;
      if (!timelineByDate[meta.date]) timelineByDate[meta.date] = { journal: [], trades: [] };
      timelineByDate[meta.date].journal.push({
        time: e.entry_time,
        title: e.title || "Untitled",
        content: e.content,
      });
    });

    (trades || []).forEach((t) => {
      const istDate = new Date(new Date(t.timestamp).getTime() + 5.5 * 3600 * 1000)
        .toISOString()
        .slice(0, 10);
      if (!timelineByDate[istDate]) timelineByDate[istDate] = { journal: [], trades: [] };
      const cleanNote = t.notes && t.notes !== "EMPTY" ? t.notes : null;
      timelineByDate[istDate].trades.push({
        time: `${t.entry_time || "?"} -> ${t.exit_time || "?"}`,
        instrument: `${t.symbol} ${t.strike_price || ""} ${t.option_type || ""}`.trim(),
        setup: t.setup,
        is_planned: t.is_planned,
        net_pnl_inr: calcNetPnl(t),
        exit_reason: t.exit_reason,
        early_exit: t.early_exit,
        sl_modified: t.sl_modified,
        sl_mod_reason: t.sl_modification_reason || t.modified_sl_reason || null,
        emotions: {
          entry: [t.entry_emotions, t.entry_emotion_notes].filter(Boolean).join(" - "),
          in_trade: [t.in_trade_emotions, t.in_trade_emotion_notes].filter(Boolean).join(" - "),
          exit: [t.exit_emotions, t.exit_emotion_notes].filter(Boolean).join(" - "),
          post_exit: [t.post_exit_emotions, t.post_exit_emotion_notes].filter(Boolean).join(" - "),
        },
        trade_note: cleanNote,
      });
    });

    const prompt = `You are an elite trading performance psychologist and quantitative behavioral analyst reviewing an Indian options trader's daily journal entries alongside their actual trade-by-trade execution logs and emotional tags.

Analyze the chronological day-by-day data below for the "${period}" period.
Your goal:
1. Uncover deep, non-obvious behavioral patterns linking what they write/feel in their journal and trade notes to their actual P&L, planning discipline (is_planned), SL tampering (sl_modified), and early exits.
2. Point out "Say vs. Do" contradictions (e.g., writing a calm pre-market rule, then taking unplanned trades or modifying stop-losses).
3. Identify exact A-Game conditions that precede their cleanest, highest-expectancy wins.
4. Give concrete, binary, actionable rules tailored specifically to their habits—no generic trading platitudes.

DATA (Chronological by IST Date):
${JSON.stringify(timelineByDate)}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: reportSchema,
        temperature: 0.3,
      },
    });

    const parsedReport = JSON.parse(response.text || "{}");

    const { data: savedRow, error: saveErr } = await supabase
      .from("journal_pattern_reports")
      .insert({
        user_id,
        period,
        report: parsedReport,
        entries_analyzed: filteredEntries.length,
        trades_analyzed: (trades || []).length,
      })
      .select("*")
      .single();

    if (saveErr) {
      return res.status(500).json({ error: saveErr.message });
    }

    return res.status(200).json(savedRow);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || "Failed to analyze journal" });
  }
}
