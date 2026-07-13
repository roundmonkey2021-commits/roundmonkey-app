// Research Lab TypeScript Types
// Matches Supabase database schema

export interface MarketSession {
  id: string;
  user_id: string;
  session_date: string; // ISO date string
  market: string;
  session_title?: string;
  session_notes?: string;
  worth_revisiting: boolean;
  created_at: string;
  updated_at: string;
}

export interface SessionContextChart {
  id: string;
  session_id: string;
  chart_type: 'nifty_50' | 'gift_nifty' | 'htf_context';
  image_url: string;
  notes?: string;
  sort_order: number;
  created_at: string;
}

export interface TradeObservation {
  id: string;
  session_id: string;
  trade_time: string; // TIME type from DB, formatted as "HH:MM:SS" or "HH:MM"
  display_order: number;
  timeframe?: string; // "5m", "15m", "1h"
  direction?: string; // "Bullish", "Bearish"
  market_basis?: string; // "GIFT Nifty", "Nifty 50"
  instrument?: string; // "43500 CE", "43400 PE"
  trade_type?: string; // "Executed", "Observed Only", "Missed", "Avoided", "Hypothetical"
  confidence?: string; // "High", "Medium", "Low"
  setup_tag?: string; // Optional organic setup tagging
  worth_revisiting: boolean;
  observation?: string;
  why_it_mattered?: string;
  execution_thought?: string;
  what_happened?: string;
  lesson?: string;
  outcome_type?: string;
  created_at: string;
  updated_at: string;
}

export interface TradeObservationChart {
  id: string;
  trade_observation_id: string;
  chart_type: string; // "CE Chart", "PE Chart", "Entry Chart", etc.
  image_url: string;
  notes?: string;
  sort_order: number;
  created_at: string;
}

// Extended types with nested data for frontend use
export interface TradeObservationWithCharts extends TradeObservation {
  charts: TradeObservationChart[];
}

export interface MarketSessionWithData extends MarketSession {
  context_charts: SessionContextChart[];
  observations: TradeObservationWithCharts[];
}

// Request/Response types for API
export interface CreateObservationRequest {
  session_id: string;
  trade_time: string; // TIME format: "HH:MM:SS"
  display_order?: number;
  timeframe?: string;
  direction?: string;
  market_basis?: string;
  instrument?: string;
  trade_type?: string;
  confidence?: string;
  setup_tag?: string;
  worth_revisiting?: boolean;
  observation?: string;
  why_it_mattered?: string;
  execution_thought?: string;
  what_happened?: string;
  lesson?: string;
}

export interface UpdateObservationRequest {
  trade_time?: string; // TIME format: "HH:MM:SS"
  display_order?: number;
  timeframe?: string;
  direction?: string;
  market_basis?: string;
  instrument?: string;
  trade_type?: string;
  confidence?: string;
  setup_tag?: string;
  worth_revisiting?: boolean;
  observation?: string;
  why_it_mattered?: string;
  execution_thought?: string;
  what_happened?: string;
  lesson?: string;
}

export interface UploadChartRequest {
  observation_id: string;
  chart_type: string;
  file: File;
}
