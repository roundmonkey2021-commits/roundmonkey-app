// Research Lab Service
// Client-side service for interacting with Research Lab backend APIs

import { supabase } from '../app/lib/supabase';
import {
  MarketSession,
  TradeObservation,
  TradeObservationChart,
  CreateObservationRequest,
  UpdateObservationRequest,
  TradeObservationWithCharts,
  SessionContextChart,
} from '../types/research-lab';

const API_BASE = 'https://rzqqzuksqkjeyxyblyhm.supabase.co/functions/v1/make-server-40b8c081';

const BUCKET_OBSERVATIONS = 'research-lab-observations';
const BUCKET_CONTEXT      = 'research-lab-context';

// ─── Auth helpers ─────────────────────────────────────────────────────────────

async function getAuthToken(): Promise<string | null> {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error || !session) return null;
  return session.access_token;
}

async function getUserId(): Promise<string> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) throw new Error('Not authenticated');
  return session.user.id;
}

// ─── API call helper ──────────────────────────────────────────────────────────

async function apiCall<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = await getAuthToken();
  if (!token) throw new Error('Not authenticated. Please login first.');

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(err.error || `API request failed with status ${response.status}`);
  }

  return response.json();
}

// ─── Storage helpers ──────────────────────────────────────────────────────────

/**
 * Extract the storage path from a Supabase public URL so we can delete the file.
 * URL format: https://{ref}.supabase.co/storage/v1/object/public/{bucket}/{path}
 * Returns null for non-Supabase URLs (e.g. old placeholder.com entries — safe to ignore).
 */
function storagePathFromUrl(url: string, bucket: string): string | null {
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return url.slice(idx + marker.length);
}

/**
 * Upload to research-lab-observations bucket.
 * Path: {userId}/{observationId}/{epoch}-{sanitisedFilename}
 */
export async function uploadObservationChart(
  file: File,
  observationId: string,
): Promise<string> {
  const userId    = await getUserId();
  const sanitised = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path      = `${userId}/${observationId}/${Date.now()}-${sanitised}`;

  const { error } = await supabase.storage
    .from(BUCKET_OBSERVATIONS)
    .upload(path, file, { upsert: false });

  if (error) throw new Error(`Storage upload failed: ${error.message}`);

  const { data } = supabase.storage.from(BUCKET_OBSERVATIONS).getPublicUrl(path);
  return data.publicUrl;
}

/**
 * Upload to research-lab-context bucket.
 * Path: {userId}/{sessionId}/{chartTypeSlug}-{epoch}-{sanitisedFilename}
 */
export async function uploadContextChart(
  file: File,
  sessionId: string,
  chartType: string,
): Promise<string> {
  const userId    = await getUserId();
  const sanitised = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const slug      = chartType.toLowerCase().replace(/\s+/g, '_');
  const path      = `${userId}/${sessionId}/${slug}-${Date.now()}-${sanitised}`;

  const { error } = await supabase.storage
    .from(BUCKET_CONTEXT)
    .upload(path, file, { upsert: false });

  if (error) throw new Error(`Storage upload failed: ${error.message}`);

  const { data } = supabase.storage.from(BUCKET_CONTEXT).getPublicUrl(path);
  return data.publicUrl;
}

// ─── Session ──────────────────────────────────────────────────────────────────

export interface SessionData {
  session: MarketSession;
  context_charts: SessionContextChart[];
  observations: TradeObservationWithCharts[];
}

export async function getOrCreateSession(date: string): Promise<SessionData> {
  return apiCall<SessionData>(`/research-lab/session/${date}`);
}

export async function updateSession(
  id: string,
  updates: Partial<MarketSession>,
): Promise<{ session: MarketSession }> {
  return apiCall(`/research-lab/session/${id}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
}

// ─── Session context charts ───────────────────────────────────────────────────

/**
 * Upload file → Storage, then persist URL in session_context_charts.
 */
export async function addSessionContextChart(
  file: File,
  sessionId: string,
  chartType: 'nifty_50' | 'gift_nifty' | 'htf_context',
  sortOrder: number,
): Promise<{ chart: SessionContextChart }> {
  const imageUrl = await uploadContextChart(file, sessionId, chartType);

  return apiCall('/research-lab/session-context-charts', {
    method: 'POST',
    body: JSON.stringify({
      session_id: sessionId,
      chart_type: chartType,
      image_url:  imageUrl,
      sort_order: sortOrder,
    }),
  });
}

/**
 * Delete context chart DB row and its Storage file.
 */
export async function deleteSessionContextChart(
  chartId: string,
  imageUrl: string,
): Promise<{ success: boolean }> {
  const path = storagePathFromUrl(imageUrl, BUCKET_CONTEXT);
  if (path) {
    await supabase.storage.from(BUCKET_CONTEXT).remove([path]);
  }

  return apiCall(`/research-lab/session-context-charts/${chartId}`, { method: 'DELETE' });
}

// ─── Observations ─────────────────────────────────────────────────────────────

export async function createObservation(
  data: CreateObservationRequest,
): Promise<{ observation: TradeObservation }> {
  return apiCall('/research-lab/observations', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateObservation(
  id: string,
  updates: UpdateObservationRequest,
): Promise<{ observation: TradeObservation }> {
  return apiCall(`/research-lab/observations/${id}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
}

export async function deleteObservation(id: string): Promise<{ success: boolean }> {
  return apiCall(`/research-lab/observations/${id}`, { method: 'DELETE' });
}

// ─── Observation charts ───────────────────────────────────────────────────────

/**
 * Upload file → Storage, then persist URL in trade_observation_charts.
 */
export async function addObservationChartWithUpload(
  file: File,
  observationId: string,
  chartType: string,
  sortOrder: number,
): Promise<{ chart: TradeObservationChart }> {
  const imageUrl = await uploadObservationChart(file, observationId);

  return addObservationChart({
    trade_observation_id: observationId,
    chart_type:           chartType,
    image_url:            imageUrl,
    sort_order:           sortOrder,
  });
}

/** Persist a chart record with an already-uploaded URL. */
export async function addObservationChart(data: {
  trade_observation_id: string;
  chart_type: string;
  image_url: string;
  sort_order: number;
}): Promise<{ chart: TradeObservationChart }> {
  return apiCall('/research-lab/observation-charts', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/**
 * Delete chart DB row and its Storage file.
 * Pass imageUrl so Storage cleanup can happen; old placeholder URLs are silently skipped.
 */
export async function deleteObservationChart(
  id: string,
  imageUrl?: string,
): Promise<{ success: boolean }> {
  if (imageUrl) {
    const path = storagePathFromUrl(imageUrl, BUCKET_OBSERVATIONS);
    if (path) {
      await supabase.storage.from(BUCKET_OBSERVATIONS).remove([path]);
    }
  }

  return apiCall(`/research-lab/observation-charts/${id}`, { method: 'DELETE' });
}
