import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router";
import {
  ArrowLeft,
  Plus,
  Star,
  Upload,
  Info,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  X,
  ImageIcon,
  Maximize2,
  Trash2,
  Loader2,
} from "lucide-react";
import { useTheme } from "../hooks/useTheme";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "./ui/tooltip";
import * as researchLabService from "../../services/researchLabService";
import type { TradeObservationWithCharts, MarketSession, SessionContextChart } from "../../types/research-lab";
import { formatTimeForDisplay, convertDisplayToTimeInput } from "../../utils/timeFormat";

interface TradeObservationUI extends Omit<TradeObservationWithCharts, "charts"> {
  isEditing: boolean;
  charts: Array<{ id: string; image_url: string; chart_type: string; sort_order: number }>;
}

type ContextKey = "nifty_50" | "gift_nifty" | "htf_context";

interface LightboxState {
  images: Array<{ url: string; label: string }>;
  index: number;
}

export function SessionWorkspace() {
  const { date } = useParams<{ date: string }>();
  const navigate = useNavigate();
  const { isDark } = useTheme();

  const [session, setSession] = useState<MarketSession | null>(null);
  const [observations, setObservations] = useState<TradeObservationUI[]>([]);
  const [contextCharts, setContextCharts] = useState<SessionContextChart[]>([]);
  const [sessionNotes, setSessionNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAddObservation, setShowAddObservation] = useState(false);
  const [sessionContextCollapsed, setSessionContextCollapsed] = useState(false);
  const [showExampleFor, setShowExampleFor] = useState<string | null>(null);
  const [showAddChart, setShowAddChart] = useState<string | null>(null);
  // Two-step Add Chart modal: 'type' = picking chart type, 'file' = ready to receive file
  const [modalStep,         setModalStep]         = useState<"type" | "file">("type");
  const [selectedChartType, setSelectedChartType] = useState<string | null>(null);
  // Replace flow: stores the chart being replaced so we delete-then-upload
  const [pendingReplaceChart, setPendingReplaceChart] = useState<{ obsId: string; chartId: string; chartType: string } | null>(null);

  // Chart upload state
  const obsChartInputRef     = useRef<HTMLInputElement>(null);
  const contextChartInputRef = useRef<HTMLInputElement>(null);
  const [pendingObsChart,     setPendingObsChart]     = useState<{ obsId: string; chartType: string } | null>(null);
  const [pendingContextType,  setPendingContextType]  = useState<ContextKey | null>(null);
  const [uploadingObsChart,   setUploadingObsChart]   = useState(false);
  const [uploadingContextType, setUploadingContextType] = useState<string | null>(null);

  // Lightbox
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);
  const [lbZoom,   setLbZoom]   = useState(1);
  const [lbPan,    setLbPan]    = useState({ x: 0, y: 0 });
  const lbDragRef  = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);
  const lbImgRef   = useRef<HTMLImageElement>(null);

  // Drag-over indicators
  const [dragOverContext, setDragOverContext] = useState<string | null>(null);
  const [dragOverObs,     setDragOverObs]     = useState<string | null>(null);

  // Stable refs for paste/drop handlers (avoid stale closures)
  const observationsRef    = useRef(observations);
  const contextChartsRef   = useRef(contextCharts);
  const sessionRef         = useRef(session);
  const showAddChartRef      = useRef(showAddChart);
  const selectedChartTypeRef = useRef(selectedChartType);
  // pasteTargetRef: set on hover/focus of a specific upload zone
  const pasteTargetRef = useRef<
    | { type: "context"; key: ContextKey }
    | { type: "obs";     obsId: string }
    | null
  >(null);

  useEffect(() => { observationsRef.current  = observations;   }, [observations]);
  useEffect(() => { contextChartsRef.current = contextCharts;  }, [contextCharts]);
  useEffect(() => { sessionRef.current       = session;        }, [session]);
  useEffect(() => { showAddChartRef.current      = showAddChart;      }, [showAddChart]);
  useEffect(() => { selectedChartTypeRef.current = selectedChartType; }, [selectedChartType]);

  // ── Upload helpers (used by paste, drop, and file-input flows) ────────────
  const doObsUpload = async (file: File, obsId: string, chartType: string) => {
    setUploadingObsChart(true);
    try {
      const sortOrder = observationsRef.current.find((o) => o.id === obsId)?.charts.length ?? 0;
      const { chart } = await researchLabService.addObservationChartWithUpload(file, obsId, chartType, sortOrder);
      setObservations((prev) =>
        prev.map((o) => (o.id === obsId ? { ...o, charts: [...o.charts, chart] } : o))
      );
    } catch (err) {
      console.error("Observation chart upload failed:", err);
      alert("Chart upload failed. Please try again.");
    } finally {
      setUploadingObsChart(false);
    }
  };

  const doContextUpload = async (file: File, chartType: ContextKey) => {
    const sess = sessionRef.current;
    if (!sess) return;
    setUploadingContextType(chartType);
    try {
      const sortOrder = contextChartsRef.current.filter((c) => c.chart_type === chartType).length;
      const { chart } = await researchLabService.addSessionContextChart(file, sess.id, chartType, sortOrder);
      setContextCharts((prev) => [...prev, chart]);
    } catch (err) {
      console.error("Context chart upload failed:", err);
      alert("Context chart upload failed. Please try again.");
    } finally {
      setUploadingContextType(null);
    }
  };

  // ── Global paste listener ─────────────────────────────────────────────────
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = Array.from(e.clipboardData?.items ?? []);
      const imageItem = items.find((i) => i.type.startsWith("image/"));
      if (!imageItem) return;
      const file = imageItem.getAsFile();
      if (!file) return;

      const target        = pasteTargetRef.current;
      const addChartObsId = showAddChartRef.current;
      const chartType     = selectedChartTypeRef.current;

      if (target?.type === "context") {
        doContextUpload(file, target.key);
      } else if (target?.type === "obs") {
        doObsUpload(file, target.obsId, "Pasted");
      } else if (addChartObsId && chartType) {
        // Modal is in step 2 — use the selected chart type
        doObsUpload(file, addChartObsId, chartType);
        setShowAddChart(null);
        setModalStep("type");
        setSelectedChartType(null);
      } else if (addChartObsId) {
        // Modal is in step 1 — paste with generic type
        doObsUpload(file, addChartObsId, "Pasted");
        setShowAddChart(null);
      }
    };

    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Lightbox keyboard navigation + zoom reset ─────────────────────────────
  useEffect(() => {
    setLbZoom(1);
    setLbPan({ x: 0, y: 0 });
  }, [lightbox?.index]);

  useEffect(() => {
    if (!lightbox) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightbox(null);
      } else if (e.key === "ArrowLeft") {
        setLightbox((prev) =>
          prev ? { ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length } : null
        );
      } else if (e.key === "ArrowRight") {
        setLightbox((prev) =>
          prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null
        );
      } else if (e.key === "+" || e.key === "=") {
        setLbZoom((z) => Math.min(z + 0.5, 5));
      } else if (e.key === "-") {
        setLbZoom((z) => { const next = Math.max(z - 0.5, 1); if (next === 1) setLbPan({ x: 0, y: 0 }); return next; });
      } else if (e.key === "0") {
        setLbZoom(1); setLbPan({ x: 0, y: 0 });
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [lightbox]);

  // ── Session load ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!date) return;
    loadSessionData();
  }, [date]);

  const loadSessionData = async () => {
    if (!date) return;
    try {
      setLoading(true);
      const data = await researchLabService.getOrCreateSession(date);
      setSession(data.session);
      setSessionNotes(data.session.session_notes || "");
      setContextCharts(data.context_charts || []);
      setObservations(
        data.observations.map((obs) => ({ ...obs, isEditing: false }))
      );
    } catch (error) {
      console.error("[LOAD SESSION] Failed:", error);
      alert(`Failed to load session: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setLoading(false);
    }
  };

  // ── Observation helpers ───────────────────────────────────────────────────
  const getSortedObservations = () =>
    [...observations].sort((a, b) => {
      if (a.trade_time === b.trade_time) return (a.display_order || 0) - (b.display_order || 0);
      return a.trade_time.localeCompare(b.trade_time);
    });

  const toggleObservation = (id: string) =>
    setObservations((prev) =>
      prev.map((obs) => (obs.id === id ? { ...obs, isEditing: !obs.isEditing } : obs))
    );

  const toggleStar = async (id: string) => {
    const obs = observations.find((o) => o.id === id);
    if (!obs) return;
    const next = !obs.worth_revisiting;
    setObservations((prev) => prev.map((o) => (o.id === id ? { ...o, worth_revisiting: next } : o)));
    try {
      await researchLabService.updateObservation(id, { worth_revisiting: next });
    } catch {
      setObservations((prev) => prev.map((o) => (o.id === id ? { ...o, worth_revisiting: !next } : o)));
    }
  };

  const addObservation = async () => {
    if (!session) return;
    try {
      setSaving(true);
      const now = new Date();
      const defaultTime = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}:00`;
      const { observation } = await researchLabService.createObservation({
        session_id: session.id,
        trade_time: defaultTime,
        display_order: observations.length,
        worth_revisiting: false,
      });
      setObservations((prev) => [...prev, { ...observation, charts: [], isEditing: true }]);
      setShowAddObservation(false);
    } catch (error) {
      alert(`Failed to create observation: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setSaving(false);
    }
  };

  const saveObservation = async (id: string) => {
    const obs = observations.find((o) => o.id === id);
    if (!obs) return;
    try {
      setSaving(true);
      await researchLabService.updateObservation(id, {
        trade_time:        obs.trade_time,
        timeframe:         obs.timeframe,
        direction:         obs.direction,
        market_basis:      obs.market_basis,
        instrument:        obs.instrument,
        trade_type:        obs.trade_type,
        confidence:        obs.confidence,
        setup_tag:         obs.setup_tag,
        observation:       obs.observation,
        why_it_mattered:   obs.why_it_mattered,
        execution_thought: obs.execution_thought,
        what_happened:     obs.what_happened,
        lesson:            obs.lesson,
      });
      setObservations((prev) => prev.map((o) => (o.id === id ? { ...o, isEditing: false } : o)));
    } catch (error) {
      console.error("Failed to save observation:", error);
    } finally {
      setSaving(false);
    }
  };

  const deleteObservation = async (id: string) => {
    if (!confirm("Delete this observation?")) return;
    try {
      await researchLabService.deleteObservation(id);
      setObservations((prev) => prev.filter((obs) => obs.id !== id));
    } catch (error) {
      console.error("Failed to delete observation:", error);
    }
  };

  const updateObservation = (id: string, updates: Partial<TradeObservationUI>) =>
    setObservations((prev) => prev.map((obs) => (obs.id === id ? { ...obs, ...updates } : obs)));

  // ── Chart type selection → step 2 (file/paste/drop zone) ────────────────
  const handleChartTypeSelect = (chartType: string) => {
    setSelectedChartType(chartType);
    setModalStep("file");
  };

  // "Choose File" in step 2 — close modal and trigger file input
  const handleChooseFileInModal = () => {
    if (!showAddChart || !selectedChartType) return;
    setPendingObsChart({ obsId: showAddChart, chartType: selectedChartType });
    setShowAddChart(null);
    setModalStep("type");
    setSelectedChartType(null);
    obsChartInputRef.current?.click();
  };

  const handleObsChartFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (pendingReplaceChart) {
      const { obsId, chartId, chartType } = pendingReplaceChart;
      setPendingReplaceChart(null);
      // Delete old chart first, then upload replacement
      const imageUrl = observationsRef.current.find((o) => o.id === obsId)?.charts.find((c) => c.id === chartId)?.image_url;
      try {
        await researchLabService.deleteObservationChart(chartId, imageUrl);
        setObservations((prev) => prev.map((obs) => obs.id === obsId ? { ...obs, charts: obs.charts.filter((c) => c.id !== chartId) } : obs));
      } catch { /* best-effort delete */ }
      await doObsUpload(file, obsId, chartType);
    } else if (pendingObsChart) {
      const { obsId, chartType } = pendingObsChart;
      setPendingObsChart(null);
      await doObsUpload(file, obsId, chartType);
    }
  };

  const handleReplaceChart = (obsId: string, chartId: string, chartType: string) => {
    setPendingReplaceChart({ obsId, chartId, chartType });
    obsChartInputRef.current?.click();
  };

  const removeChart = async (obsId: string, chartId: string) => {
    const imageUrl = observations.find((o) => o.id === obsId)?.charts.find((c) => c.id === chartId)?.image_url;
    try {
      await researchLabService.deleteObservationChart(chartId, imageUrl);
      setObservations((prev) =>
        prev.map((obs) =>
          obs.id === obsId ? { ...obs, charts: obs.charts.filter((c) => c.id !== chartId) } : obs
        )
      );
    } catch (error) {
      console.error("Failed to delete chart:", error);
    }
  };

  const handleContextUploadClick = (chartType: ContextKey) => {
    setPendingContextType(chartType);
    contextChartInputRef.current?.click();
  };

  const handleContextChartFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !pendingContextType) return;
    const chartType = pendingContextType;
    setPendingContextType(null);
    await doContextUpload(file, chartType);
  };

  const removeContextChart = async (chartId: string, imageUrl: string) => {
    try {
      await researchLabService.deleteSessionContextChart(chartId, imageUrl);
      setContextCharts((prev) => prev.filter((c) => c.id !== chartId));
    } catch (err) {
      console.error("Failed to delete context chart:", err);
    }
  };

  // ── Drag & drop handlers ──────────────────────────────────────────────────
  const handleContextDrop = (e: React.DragEvent, key: ContextKey) => {
    e.preventDefault();
    setDragOverContext(null);
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    doContextUpload(file, key);
  };

  const handleObsDrop = (e: React.DragEvent, obsId: string) => {
    e.preventDefault();
    setDragOverObs(null);
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    doObsUpload(file, obsId, "Dropped");
  };

  // ── Lightbox helpers ──────────────────────────────────────────────────────
  const openObsLightbox = (obs: TradeObservationUI, startIndex: number) => {
    const images = obs.charts
      .filter((c) => c.image_url && !c.image_url.includes("placeholder.com"))
      .map((c) => ({ url: c.image_url, label: c.chart_type }));
    if (images.length === 0) return;
    setLightbox({ images, index: startIndex });
  };

  const openContextLightbox = (url: string, label: string, allContextCharts: SessionContextChart[]) => {
    const images = allContextCharts
      .filter((c) => c.image_url && !c.image_url.includes("placeholder.com"))
      .map((c) => ({ url: c.image_url, label: c.chart_type.replace("_", " ").toUpperCase() }));
    const index = images.findIndex((i) => i.url === url);
    setLightbox({ images, index: Math.max(0, index) });
  };

  // ── Session notes ─────────────────────────────────────────────────────────
  const saveSessionNotes = async () => {
    if (!session) return;
    try {
      await researchLabService.updateSession(session.id, { session_notes: sessionNotes });
    } catch (error) {
      console.error("Failed to save session notes:", error);
    }
  };

  // ── Derived ───────────────────────────────────────────────────────────────
  const formattedDate = date
    ? new Date(date).toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "";

  const getTradeNumber = (obsId: string) =>
    getSortedObservations().findIndex((obs) => obs.id === obsId) + 1;

  const sortedObservations = getSortedObservations();

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${isDark ? "bg-[#0A0A0A]" : "bg-neutral-50"}`}>
        <Loader2 className={`size-8 animate-spin ${isDark ? "text-zinc-600" : "text-neutral-400"}`} />
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${isDark ? "bg-[#0A0A0A]" : "bg-neutral-50"}`}>
      <div className="mx-auto max-w-[1600px] px-8 py-8">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/research-lab")}
              className={`p-2 rounded-lg transition-colors ${
                isDark ? "hover:bg-zinc-900 text-zinc-400" : "hover:bg-neutral-100 text-neutral-600"
              }`}
            >
              <ArrowLeft className="size-5" />
            </button>
            <div>
              <h1 className={`text-2xl font-bold tracking-tight ${isDark ? "text-white" : "text-neutral-900"}`}>
                Market Session
              </h1>
              <p className={`mt-0.5 text-sm ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>
                {formattedDate}
              </p>
            </div>
          </div>
          <Button
            onClick={() => setShowAddObservation(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white"
            disabled={saving || !session}
          >
            {saving ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Plus className="size-4 mr-2" />}
            Add Observation
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
          {/* Main Content */}
          <div className="space-y-6">
            {/* Session Context */}
            <div className={`rounded-2xl border shadow-sm transition-all ${isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"}`}>
              <button
                onClick={() => setSessionContextCollapsed(!sessionContextCollapsed)}
                className="w-full px-6 py-4 flex items-center justify-between"
              >
                <h3 className={`text-sm font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}>
                  Session Context
                </h3>
                {sessionContextCollapsed
                  ? <ChevronDown className={`size-4 ${isDark ? "text-zinc-400" : "text-neutral-400"}`} />
                  : <ChevronUp className={`size-4 ${isDark ? "text-zinc-400" : "text-neutral-400"}`} />
                }
              </button>

              {!sessionContextCollapsed && (
                <div className="px-6 pb-4">
                  <div className="grid grid-cols-2 gap-4">
                    {(
                      [
                        { key: "nifty_50"   as ContextKey, label: "Nifty 50 Chart"   },
                        { key: "gift_nifty" as ContextKey, label: "GIFT Nifty Chart"  },
                      ]
                    ).map(({ key, label }) => {
                      const existing   = contextCharts.find((c) => c.chart_type === key);
                      const isUploading = uploadingContextType === key;
                      const isDragOver  = dragOverContext === key;

                      return (
                        <div
                          key={key}
                          className={`rounded-lg border overflow-hidden transition-colors ${
                            isDragOver
                              ? isDark ? "border-indigo-500 bg-indigo-500/10" : "border-indigo-400 bg-indigo-50"
                              : isDark ? "border-zinc-800 bg-zinc-900"        : "border-neutral-200 bg-neutral-50"
                          }`}
                          onDragOver={(e) => { e.preventDefault(); setDragOverContext(key); }}
                          onDragLeave={() => setDragOverContext(null)}
                          onDrop={(e) => handleContextDrop(e, key)}
                          onMouseEnter={() => { pasteTargetRef.current = { type: "context", key }; }}
                          onMouseLeave={() => { pasteTargetRef.current = null; }}
                        >
                          {/* Slot header */}
                          <div className={`px-3 py-2 flex items-center justify-between border-b ${isDark ? "border-zinc-800" : "border-neutral-200"}`}>
                            <span className={`text-xs font-medium ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>
                              {label}
                            </span>
                            <div className="flex items-center gap-2">
                              {existing && (
                                <button
                                  onClick={() => removeContextChart(existing.id, existing.image_url)}
                                  className={`${isDark ? "text-zinc-600 hover:text-red-400" : "text-neutral-400 hover:text-red-600"}`}
                                >
                                  <X className="size-3.5" />
                                </button>
                              )}
                              <button
                                disabled={isUploading}
                                onClick={() => handleContextUploadClick(key)}
                                className={`${isDark ? "text-indigo-400 hover:text-indigo-300" : "text-indigo-600 hover:text-indigo-700"} disabled:opacity-40`}
                                title="Upload or Ctrl+V to paste"
                              >
                                {isUploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                              </button>
                            </div>
                          </div>

                          {/* Image area */}
                          <div className={`aspect-[4/3] flex items-center justify-center ${isDark ? "bg-zinc-900" : "bg-neutral-100"}`}>
                            {existing ? (
                              <img
                                src={existing.image_url}
                                alt={label}
                                className="w-full h-full object-cover cursor-zoom-in"
                                onClick={() => openContextLightbox(existing.image_url, label, contextCharts)}
                              />
                            ) : (
                              <div className="text-center pointer-events-none">
                                <ImageIcon className={`size-6 mx-auto mb-1.5 ${isDark ? "text-zinc-600" : "text-neutral-400"}`} />
                                <p className={`text-[10px] ${isDark ? "text-zinc-500" : "text-neutral-500"}`}>
                                  {isDragOver ? "Drop to upload" : "Drag, paste, or upload"}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Observations Timeline */}
            {sortedObservations.length === 0 ? (
              <div className={`rounded-2xl border p-12 text-center shadow-sm ${isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"}`}>
                <p className={`text-sm ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>
                  No observations yet. Click "Add Observation" to start documenting your session.
                </p>
              </div>
            ) : (
              <div className="relative space-y-4">
                <div className={`absolute left-[18px] top-8 bottom-8 w-px ${isDark ? "bg-zinc-800" : "bg-neutral-200"}`} />

                {sortedObservations.map((obs) => {
                  const tradeNumber = getTradeNumber(obs.id);

                  return (
                    <div key={obs.id} className="relative">
                      <div className={`absolute left-3 top-6 size-3 rounded-full border-2 ${
                        obs.worth_revisiting
                          ? "bg-amber-500 border-amber-500"
                          : isDark ? "bg-zinc-950 border-zinc-700" : "bg-white border-neutral-300"
                      }`} />

                      <div className="ml-12">
                        <div className={`rounded-2xl border shadow-sm transition-all ${isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"}`}>
                          {/* REVIEW MODE */}
                          {!obs.isEditing ? (
                            <div
                              className={`px-5 py-3 flex items-center justify-between border-b cursor-pointer ${isDark ? "border-zinc-800" : "border-neutral-200"}`}
                              onClick={() => toggleObservation(obs.id)}
                            >
                              <div className="flex items-center gap-3 flex-1">
                                <span className={`text-xs font-mono font-bold ${isDark ? "text-zinc-300" : "text-neutral-600"}`}>
                                  #{tradeNumber}
                                </span>
                                <span className={`text-xl font-black font-mono ${isDark ? "text-indigo-400" : "text-indigo-600"}`}>
                                  {formatTimeForDisplay(obs.trade_time) || "--:--"}
                                </span>
                                {obs.timeframe && (
                                  <span className={`px-2.5 py-1 rounded text-xs font-semibold ${isDark ? "bg-zinc-800 text-zinc-300" : "bg-neutral-100 text-neutral-700"}`}>
                                    {obs.timeframe}
                                  </span>
                                )}
                                {obs.direction && (
                                  <span className={`px-2.5 py-1 rounded text-xs font-semibold ${
                                    obs.direction === "Bullish" ? "bg-emerald-500/20 text-emerald-500" : "bg-rose-500/20 text-rose-500"
                                  }`}>
                                    {obs.direction}
                                  </span>
                                )}
                                {obs.setup_tag && (
                                  <span className={`px-2.5 py-1 rounded text-xs font-medium ${isDark ? "bg-violet-500/20 text-violet-400" : "bg-violet-100 text-violet-700"}`}>
                                    {obs.setup_tag}
                                  </span>
                                )}
                                {obs.market_basis && (
                                  <span className={`text-xs font-medium ${isDark ? "text-zinc-500" : "text-neutral-500"}`}>
                                    {obs.market_basis}
                                  </span>
                                )}
                                {obs.instrument && (
                                  <span className={`text-sm font-semibold ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>
                                    {obs.instrument}
                                  </span>
                                )}
                                {obs.trade_type && (
                                  <span className={`px-2.5 py-1 rounded text-xs font-medium ${isDark ? "bg-indigo-500/20 text-indigo-400" : "bg-indigo-100 text-indigo-700"}`}>
                                    {obs.trade_type}
                                  </span>
                                )}
                                {obs.confidence && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span className={`px-2.5 py-1 rounded text-xs font-semibold cursor-help ${
                                        obs.confidence === "High"   ? "bg-green-500/20 text-green-500"
                                        : obs.confidence === "Medium" ? "bg-amber-500/20 text-amber-500"
                                        : "bg-zinc-500/20 text-zinc-400"
                                      }`}>
                                        {obs.confidence}
                                      </span>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p className="text-xs max-w-xs">
                                        Confidence measures clarity of market interpretation, not emotional confidence.
                                      </p>
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={(e) => { e.stopPropagation(); deleteObservation(obs.id); }}
                                  className={`p-1.5 rounded transition-colors ${isDark ? "text-zinc-400 hover:text-red-400 hover:bg-red-400/10" : "text-neutral-500 hover:text-red-600 hover:bg-red-50"}`}
                                >
                                  <Trash2 className="size-4" />
                                </button>
                                <button
                                  onClick={(e) => { e.stopPropagation(); toggleStar(obs.id); }}
                                  className={`p-1.5 rounded transition-colors ${isDark ? "hover:bg-amber-400/10" : "hover:bg-amber-50"}`}
                                >
                                  <Star className={`size-4 ${
                                    obs.worth_revisiting ? "fill-amber-400 text-amber-400"
                                    : isDark ? "text-zinc-400" : "text-neutral-500"
                                  }`} />
                                </button>
                                <ChevronDown className={`size-5 ${isDark ? "text-zinc-400" : "text-neutral-400"}`} />
                              </div>
                            </div>
                          ) : (
                            /* EDIT MODE header */
                            <div className={`px-5 py-3 space-y-3 border-b ${isDark ? "border-zinc-800" : "border-neutral-200"}`}>
                              <div className="flex items-center justify-between">
                                <span className={`text-xs font-mono font-bold ${isDark ? "text-zinc-300" : "text-neutral-600"}`}>
                                  #{tradeNumber}
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => deleteObservation(obs.id)}
                                    className={`p-1.5 rounded transition-colors ${isDark ? "text-zinc-400 hover:text-red-400 hover:bg-red-400/10" : "text-neutral-500 hover:text-red-600 hover:bg-red-50"}`}
                                  >
                                    <Trash2 className="size-4" />
                                  </button>
                                  <button onClick={() => toggleStar(obs.id)} className={`p-1.5 rounded transition-colors ${isDark ? "hover:bg-amber-400/10" : "hover:bg-amber-50"}`}>
                                    <Star className={`size-4 ${
                                      obs.worth_revisiting ? "fill-amber-400 text-amber-400"
                                      : isDark ? "text-zinc-400" : "text-neutral-500"
                                    }`} />
                                  </button>
                                  <button
                                    onClick={() => saveObservation(obs.id)}
                                    className="text-xs px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-medium"
                                    disabled={saving}
                                  >
                                    {saving ? "Saving..." : "Save"}
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-4 gap-3">
                                <div>
                                  <label className={`text-xs font-semibold mb-1 block ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Time</label>
                                  <Input
                                    type="time"
                                    value={convertDisplayToTimeInput(formatTimeForDisplay(obs.trade_time))}
                                    onChange={(e) => {
                                      const [h, m] = e.target.value.split(":");
                                      updateObservation(obs.id, { trade_time: `${h}:${m}:00` });
                                    }}
                                    className={`h-8 text-xs ${isDark ? "bg-zinc-900 border-zinc-700" : "bg-white border-neutral-200"}`}
                                  />
                                </div>
                                <div>
                                  <label className={`text-xs font-semibold mb-1 block ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Timeframe</label>
                                  <Select value={obs.timeframe || ""} onValueChange={(v) => updateObservation(obs.id, { timeframe: v })}>
                                    <SelectTrigger className={`h-8 text-xs ${isDark ? "bg-zinc-900 border-zinc-700" : "bg-white border-neutral-200"}`}>
                                      <SelectValue placeholder="Select" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {["1m","3m","5m","15m","1h"].map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                </div>
                                <div>
                                  <label className={`text-xs font-semibold mb-1 block ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Direction</label>
                                  <Select value={obs.direction || ""} onValueChange={(v) => updateObservation(obs.id, { direction: v })}>
                                    <SelectTrigger className={`h-8 text-xs ${isDark ? "bg-zinc-900 border-zinc-700" : "bg-white border-neutral-200"}`}>
                                      <SelectValue placeholder="Select" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="Bullish">Bullish</SelectItem>
                                      <SelectItem value="Bearish">Bearish</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                                <div>
                                  <label className={`text-xs font-semibold mb-1 block ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Confidence</label>
                                  <Select value={obs.confidence || ""} onValueChange={(v) => updateObservation(obs.id, { confidence: v })}>
                                    <SelectTrigger className={`h-8 text-xs ${isDark ? "bg-zinc-900 border-zinc-700" : "bg-white border-neutral-200"}`}>
                                      <SelectValue placeholder="Select" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="High">High</SelectItem>
                                      <SelectItem value="Medium">Medium</SelectItem>
                                      <SelectItem value="Low">Low</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                              </div>

                              <div className="grid grid-cols-3 gap-3">
                                <div>
                                  <label className={`text-xs font-semibold mb-1 block ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Market Basis</label>
                                  <Select value={obs.market_basis || ""} onValueChange={(v) => updateObservation(obs.id, { market_basis: v })}>
                                    <SelectTrigger className={`h-8 text-xs ${isDark ? "bg-zinc-900 border-zinc-700" : "bg-white border-neutral-200"}`}>
                                      <SelectValue placeholder="Select" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="GIFT Nifty">GIFT Nifty</SelectItem>
                                      <SelectItem value="Nifty 50">Nifty 50</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                                <div>
                                  <label className={`text-xs font-semibold mb-1 block ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Instrument</label>
                                  <Input
                                    value={obs.instrument || ""}
                                    onChange={(e) => updateObservation(obs.id, { instrument: e.target.value })}
                                    placeholder="24000 CE"
                                    className={`h-8 text-xs ${isDark ? "bg-zinc-900 border-zinc-700" : "bg-white border-neutral-200"}`}
                                  />
                                </div>
                                <div>
                                  <label className={`text-xs font-semibold mb-1 block ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Trade Type</label>
                                  <Select value={obs.trade_type || ""} onValueChange={(v) => updateObservation(obs.id, { trade_type: v })}>
                                    <SelectTrigger className={`h-8 text-xs ${isDark ? "bg-zinc-900 border-zinc-700" : "bg-white border-neutral-200"}`}>
                                      <SelectValue placeholder="Select" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="Executed">Executed</SelectItem>
                                      <SelectItem value="Observed Only">Observed Only</SelectItem>
                                      <SelectItem value="Missed">Missed</SelectItem>
                                      <SelectItem value="Avoided">Avoided</SelectItem>
                                      <SelectItem value="Hypothetical">Hypothetical</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                              </div>

                              <div>
                                <label className={`text-xs font-semibold mb-1 block ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Setup Tag (Optional)</label>
                                <Input
                                  value={obs.setup_tag || ""}
                                  onChange={(e) => updateObservation(obs.id, { setup_tag: e.target.value })}
                                  placeholder="Opening Reclaim, Liquidity Sweep, CE Expansion..."
                                  className={`h-8 text-xs ${isDark ? "bg-zinc-900 border-zinc-700" : "bg-white border-neutral-200"}`}
                                />
                              </div>
                            </div>
                          )}

                          {/* EDIT MODE body — chart-first layout */}
                          {obs.isEditing && (
                            <div className="p-5">
                              <div className="grid grid-cols-[1fr_400px] gap-6">
                                {/* LEFT: Charts */}
                                <div className="space-y-4">
                                  <div className="flex items-center justify-between mb-2">
                                    <h4 className={`text-sm font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}>Charts</h4>
                                    <button
                                      onClick={() => { setShowAddChart(obs.id); setModalStep("type"); setSelectedChartType(null); }}
                                      className={`text-xs flex items-center gap-1 px-2 py-1 rounded ${
                                        isDark ? "text-indigo-400 hover:bg-indigo-500/10" : "text-indigo-600 hover:bg-indigo-50"
                                      }`}
                                    >
                                      <Plus className="size-3" />
                                      <span>Add Chart</span>
                                    </button>
                                  </div>

                                  {/* Drop zone wraps both empty state and chart grid */}
                                  <div
                                    onDragOver={(e) => { e.preventDefault(); setDragOverObs(obs.id); }}
                                    onDragLeave={() => setDragOverObs(null)}
                                    onDrop={(e) => handleObsDrop(e, obs.id)}
                                    onMouseEnter={() => { pasteTargetRef.current = { type: "obs", obsId: obs.id }; }}
                                    onMouseLeave={() => { pasteTargetRef.current = null; }}
                                    className={`rounded-xl transition-colors ${
                                      dragOverObs === obs.id
                                        ? isDark ? "ring-2 ring-indigo-500 bg-indigo-500/5" : "ring-2 ring-indigo-400 bg-indigo-50"
                                        : ""
                                    }`}
                                  >
                                    {obs.charts.length === 0 ? (
                                      <div className={`border-2 border-dashed rounded-xl p-12 text-center ${
                                        dragOverObs === obs.id
                                          ? isDark ? "border-indigo-500" : "border-indigo-400"
                                          : isDark ? "border-zinc-800 bg-zinc-900/50" : "border-neutral-200 bg-neutral-50"
                                      }`}>
                                        <ImageIcon className={`size-10 mx-auto mb-3 ${isDark ? "text-zinc-600" : "text-neutral-400"}`} />
                                        <p className={`text-sm font-medium mb-1 ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>
                                          {dragOverObs === obs.id ? "Drop to upload" : "No charts yet"}
                                        </p>
                                        <p className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-500"}`}>
                                          Drag & drop, Ctrl+V, or click "Add Chart"
                                        </p>
                                      </div>
                                    ) : (
                                      <div className="grid grid-cols-2 gap-3">
                                        {obs.charts.map((chart, chartIdx) => {
                                          const hasRealImage = chart.image_url && !chart.image_url.includes("placeholder.com");
                                          return (
                                            <div
                                              key={chart.id}
                                              className={`rounded-lg border overflow-hidden ${
                                                isDark ? "border-zinc-800 bg-zinc-900" : "border-neutral-200 bg-neutral-50"
                                              }`}
                                            >
                                              {/* Image with hover overlay actions */}
                                              <div className={`aspect-video relative flex items-center justify-center overflow-hidden group/chart ${isDark ? "bg-zinc-900" : "bg-neutral-100"}`}>
                                                {hasRealImage ? (
                                                  <>
                                                    <img
                                                      src={chart.image_url}
                                                      alt={chart.chart_type}
                                                      className="w-full h-full object-cover cursor-zoom-in"
                                                      onClick={() => openObsLightbox(obs, chartIdx)}
                                                    />
                                                    {/* Overlay: dim + action buttons on hover */}
                                                    <div className="absolute inset-0 bg-black/0 group-hover/chart:bg-black/25 transition-colors pointer-events-none" />
                                                    <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover/chart:opacity-100 transition-opacity">
                                                      <button
                                                        onClick={(e) => { e.stopPropagation(); handleReplaceChart(obs.id, chart.id, chart.chart_type); }}
                                                        className="bg-black/60 hover:bg-black/80 text-white rounded p-1.5"
                                                        title="Replace image"
                                                      >
                                                        <Upload className="size-3" />
                                                      </button>
                                                      <button
                                                        onClick={(e) => { e.stopPropagation(); removeChart(obs.id, chart.id); }}
                                                        className="bg-black/60 hover:bg-red-600 text-white rounded p-1.5"
                                                        title="Delete chart"
                                                      >
                                                        <X className="size-3" />
                                                      </button>
                                                    </div>
                                                  </>
                                                ) : (
                                                  <Maximize2 className={`size-8 ${isDark ? "text-zinc-600" : "text-neutral-400"}`} />
                                                )}
                                              </div>
                                              {/* Label row */}
                                              <div className={`px-3 py-2 flex items-center justify-between border-t ${isDark ? "border-zinc-800" : "border-neutral-100"}`}>
                                                <p className={`text-xs font-medium ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>
                                                  {chart.chart_type}
                                                </p>
                                                {!hasRealImage && (
                                                  <button
                                                    onClick={() => removeChart(obs.id, chart.id)}
                                                    className={`p-0.5 ${isDark ? "text-zinc-600 hover:text-red-400" : "text-neutral-400 hover:text-red-600"}`}
                                                  >
                                                    <X className="size-3" />
                                                  </button>
                                                )}
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>

                                  {/* Add Chart Modal — two-step */}
                                  {showAddChart === obs.id && (
                                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                                      <div className={`rounded-2xl p-6 max-w-md w-full mx-4 ${isDark ? "bg-zinc-950 border border-zinc-800" : "bg-white"}`}>
                                        <div className="flex items-center justify-between mb-4">
                                          <div className="flex items-center gap-2">
                                            {modalStep === "file" && (
                                              <button
                                                onClick={() => { setModalStep("type"); setSelectedChartType(null); }}
                                                className={`p-1 rounded ${isDark ? "text-zinc-400 hover:text-white" : "text-neutral-400 hover:text-neutral-700"}`}
                                              >
                                                <ChevronLeft className="size-4" />
                                              </button>
                                            )}
                                            <h3 className={`text-lg font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}>
                                              {modalStep === "type" ? "Add Chart" : selectedChartType}
                                            </h3>
                                          </div>
                                          <button
                                            onClick={() => { setShowAddChart(null); setModalStep("type"); setSelectedChartType(null); }}
                                            className={isDark ? "text-zinc-400" : "text-neutral-400"}
                                          >
                                            <X className="size-5" />
                                          </button>
                                        </div>

                                        {modalStep === "type" ? (
                                          <>
                                            <p className={`text-sm mb-4 ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>
                                              Select chart type:
                                            </p>
                                            <div className="grid grid-cols-2 gap-2">
                                              {["CE Chart","PE Chart","Entry Chart","Exit Chart","Structure Chart","Reclaim Chart","HTF Context","Other"].map((ct) => (
                                                <button
                                                  key={ct}
                                                  onClick={() => handleChartTypeSelect(ct)}
                                                  className={`px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                                                    isDark
                                                      ? "bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-800"
                                                      : "bg-neutral-50 hover:bg-neutral-100 text-neutral-900 border border-neutral-200"
                                                  }`}
                                                >
                                                  {ct}
                                                </button>
                                              ))}
                                            </div>
                                          </>
                                        ) : (
                                          /* Step 2: receive the file */
                                          <div
                                            className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
                                              isDark ? "border-zinc-700 hover:border-indigo-500" : "border-neutral-300 hover:border-indigo-400"
                                            }`}
                                            onDragOver={(e) => e.preventDefault()}
                                            onDrop={(e) => {
                                              e.preventDefault();
                                              const file = e.dataTransfer.files?.[0];
                                              if (file && file.type.startsWith("image/") && showAddChart && selectedChartType) {
                                                doObsUpload(file, showAddChart, selectedChartType);
                                                setShowAddChart(null);
                                                setModalStep("type");
                                                setSelectedChartType(null);
                                              }
                                            }}
                                          >
                                            <ImageIcon className={`size-8 mx-auto mb-3 ${isDark ? "text-zinc-500" : "text-neutral-400"}`} />
                                            <p className={`text-sm font-medium mb-1 ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>
                                              Choose File, Drag & Drop, or Paste Screenshot
                                            </p>
                                            <p className={`text-xs mb-4 ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>
                                              Ctrl+V to paste directly from clipboard
                                            </p>
                                            <button
                                              onClick={handleChooseFileInModal}
                                              className="px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white"
                                            >
                                              Choose File
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  )}

                                  {uploadingObsChart && pendingObsChart === null && (
                                    <div className="flex items-center gap-2 mt-2">
                                      <Loader2 className={`size-3.5 animate-spin ${isDark ? "text-zinc-400" : "text-neutral-400"}`} />
                                      <span className={`text-xs ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Uploading chart…</span>
                                    </div>
                                  )}
                                </div>

                                {/* RIGHT: Thinking Panel */}
                                <div className="space-y-4">
                                  {/* Observation */}
                                  <div className="space-y-1.5">
                                    <div className="flex items-center gap-1.5">
                                      <span className={`text-sm font-semibold ${isDark ? "text-zinc-200" : "text-neutral-800"}`}>Observation</span>
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <button className={`${isDark ? "text-zinc-500" : "text-neutral-400"}`}><Info className="size-3" /></button>
                                        </TooltipTrigger>
                                        <TooltipContent><p className="text-xs">What did the market do?</p></TooltipContent>
                                      </Tooltip>
                                      <button
                                        onClick={() => setShowExampleFor(showExampleFor === "observation" ? null : "observation")}
                                        className={`text-[10px] px-1.5 py-0.5 rounded ${isDark ? "text-indigo-400 hover:bg-indigo-500/10" : "text-indigo-600 hover:bg-indigo-50"}`}
                                      >ⓘ Example</button>
                                    </div>
                                    <Textarea
                                      value={obs.observation || ""}
                                      onChange={(e) => updateObservation(obs.id, { observation: e.target.value })}
                                      placeholder="CE premiums expanded rapidly..."
                                      className={`resize-none text-sm leading-relaxed ${isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-neutral-200"}`}
                                      rows={2}
                                    />
                                    {showExampleFor === "observation" && (
                                      <div className={`p-3 rounded-lg text-xs ${isDark ? "bg-zinc-900 border border-zinc-800" : "bg-neutral-50 border border-neutral-200"}`}>
                                        <p className={`font-semibold mb-2 ${isDark ? "text-white" : "text-neutral-900"}`}>Examples:</p>
                                        <p className={`${isDark ? "text-red-400" : "text-red-600"} mb-1`}>✗ Weak: "Market moved up."</p>
                                        <p className={`${isDark ? "text-green-400" : "text-green-600"}`}>✓ Better: "CE premiums expanded rapidly after Nifty reclaimed opening range with aggressive buying candles."</p>
                                      </div>
                                    )}
                                  </div>

                                  {/* Why It Mattered */}
                                  <div className="space-y-1.5">
                                    <div className="flex items-center gap-1.5">
                                      <span className={`text-sm font-semibold ${isDark ? "text-zinc-200" : "text-neutral-800"}`}>Why It Mattered</span>
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <button className={`${isDark ? "text-zinc-500" : "text-neutral-400"}`}><Info className="size-3" /></button>
                                        </TooltipTrigger>
                                        <TooltipContent><p className="text-xs">Why was this behavior important?</p></TooltipContent>
                                      </Tooltip>
                                      <button
                                        onClick={() => setShowExampleFor(showExampleFor === "whyItMatters" ? null : "whyItMatters")}
                                        className={`text-[10px] px-1.5 py-0.5 rounded ${isDark ? "text-indigo-400 hover:bg-indigo-500/10" : "text-indigo-600 hover:bg-indigo-50"}`}
                                      >ⓘ Example</button>
                                    </div>
                                    <Textarea
                                      value={obs.why_it_mattered || ""}
                                      onChange={(e) => updateObservation(obs.id, { why_it_mattered: e.target.value })}
                                      placeholder="Showed hidden buyer strength..."
                                      className={`resize-none text-sm leading-relaxed ${isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-neutral-200"}`}
                                      rows={2}
                                    />
                                    {showExampleFor === "whyItMatters" && (
                                      <div className={`p-3 rounded-lg text-xs ${isDark ? "bg-zinc-900 border border-zinc-800" : "bg-neutral-50 border border-neutral-200"}`}>
                                        <p className={`font-semibold mb-2 ${isDark ? "text-white" : "text-neutral-900"}`}>Examples:</p>
                                        <p className={`${isDark ? "text-red-400" : "text-red-600"} mb-1`}>✗ Weak: "Strong move."</p>
                                        <p className={`${isDark ? "text-green-400" : "text-green-600"}`}>✓ Better: "CE expansion during pullback suggested hidden strength — buyer liquidity was absorbing selling pressure."</p>
                                      </div>
                                    )}
                                  </div>

                                  {/* Execution Thought */}
                                  <div className="space-y-1.5">
                                    <div className="flex items-center gap-1.5">
                                      <span className={`text-sm font-semibold ${isDark ? "text-zinc-200" : "text-neutral-800"}`}>Execution Thought</span>
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <button className={`${isDark ? "text-zinc-500" : "text-neutral-400"}`}><Info className="size-3" /></button>
                                        </TooltipTrigger>
                                        <TooltipContent><p className="text-xs">Your decision process</p></TooltipContent>
                                      </Tooltip>
                                      <button
                                        onClick={() => setShowExampleFor(showExampleFor === "executionThought" ? null : "executionThought")}
                                        className={`text-[10px] px-1.5 py-0.5 rounded ${isDark ? "text-indigo-400 hover:bg-indigo-500/10" : "text-indigo-600 hover:bg-indigo-50"}`}
                                      >ⓘ Example</button>
                                    </div>
                                    <Textarea
                                      value={obs.execution_thought || ""}
                                      onChange={(e) => updateObservation(obs.id, { execution_thought: e.target.value })}
                                      placeholder="Waited for confirmation..."
                                      className={`resize-none text-sm leading-relaxed ${isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-neutral-200"}`}
                                      rows={2}
                                    />
                                    {showExampleFor === "executionThought" && (
                                      <div className={`p-3 rounded-lg text-xs ${isDark ? "bg-zinc-900 border border-zinc-800" : "bg-neutral-50 border border-neutral-200"}`}>
                                        <p className={`font-semibold mb-2 ${isDark ? "text-white" : "text-neutral-900"}`}>Examples:</p>
                                        <p className={`${isDark ? "text-red-400" : "text-red-600"} mb-1`}>✗ Weak: "Wanted to buy."</p>
                                        <p className={`${isDark ? "text-green-400" : "text-green-600"}`}>✓ Better: "Waited for reclaim candle to close before participating — avoided chasing the initial spike."</p>
                                      </div>
                                    )}
                                  </div>

                                  {/* Additional fields */}
                                  <details className="group" open>
                                    <summary className={`text-xs font-medium cursor-pointer list-none flex items-center gap-1 ${isDark ? "text-zinc-500 hover:text-zinc-400" : "text-neutral-500 hover:text-neutral-600"}`}>
                                      <ChevronDown className="size-3 group-open:rotate-180 transition-transform" />
                                      More Details
                                    </summary>
                                    <div className="mt-3 space-y-3">
                                      <div className="space-y-1.5">
                                        <div className="flex items-center gap-1.5">
                                          <span className={`text-sm font-semibold ${isDark ? "text-zinc-200" : "text-neutral-800"}`}>What Happened</span>
                                          <button
                                            onClick={() => setShowExampleFor(showExampleFor === "whatHappened" ? null : "whatHappened")}
                                            className={`text-[10px] px-1.5 py-0.5 rounded ${isDark ? "text-indigo-400 hover:bg-indigo-500/10" : "text-indigo-600 hover:bg-indigo-50"}`}
                                          >ⓘ Example</button>
                                        </div>
                                        <Textarea
                                          value={obs.what_happened || ""}
                                          onChange={(e) => updateObservation(obs.id, { what_happened: e.target.value })}
                                          placeholder="Continuation followed..."
                                          className={`resize-none text-sm leading-relaxed ${isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-neutral-200"}`}
                                          rows={2}
                                        />
                                        {showExampleFor === "whatHappened" && (
                                          <div className={`p-3 rounded-lg text-xs ${isDark ? "bg-zinc-900 border border-zinc-800" : "bg-neutral-50 border border-neutral-200"}`}>
                                            <p className={`font-semibold mb-2 ${isDark ? "text-white" : "text-neutral-900"}`}>Examples:</p>
                                            <p className={`${isDark ? "text-red-400" : "text-red-600"} mb-1`}>✗ Weak: "Price went higher."</p>
                                            <p className={`${isDark ? "text-green-400" : "text-green-600"}`}>✓ Better: "CE maintained premium expansion through 10:15 AM, then consolidated before next leg higher."</p>
                                          </div>
                                        )}
                                      </div>
                                      <div className="space-y-1.5">
                                        <div className="flex items-center gap-1.5">
                                          <span className={`text-sm font-semibold ${isDark ? "text-zinc-200" : "text-neutral-800"}`}>Lesson</span>
                                          <button
                                            onClick={() => setShowExampleFor(showExampleFor === "lesson" ? null : "lesson")}
                                            className={`text-[10px] px-1.5 py-0.5 rounded ${isDark ? "text-indigo-400 hover:bg-indigo-500/10" : "text-indigo-600 hover:bg-indigo-50"}`}
                                          >ⓘ Example</button>
                                        </div>
                                        <Textarea
                                          value={obs.lesson || ""}
                                          onChange={(e) => updateObservation(obs.id, { lesson: e.target.value })}
                                          placeholder="Key takeaway..."
                                          className={`resize-none text-sm leading-relaxed ${isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-neutral-200"}`}
                                          rows={2}
                                        />
                                        {showExampleFor === "lesson" && (
                                          <div className={`p-3 rounded-lg text-xs ${isDark ? "bg-zinc-900 border border-zinc-800" : "bg-neutral-50 border border-neutral-200"}`}>
                                            <p className={`font-semibold mb-2 ${isDark ? "text-white" : "text-neutral-900"}`}>Examples:</p>
                                            <p className={`${isDark ? "text-red-400" : "text-red-600"} mb-1`}>✗ Weak: "Trust the setup."</p>
                                            <p className={`${isDark ? "text-green-400" : "text-green-600"}`}>✓ Better: "CE expansion during minor pullbacks reveals absorption zones — wait for candle close confirmation before entry."</p>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </details>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Panel */}
          <div className="space-y-6">
            <div className={`rounded-2xl border p-5 shadow-sm ${isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"}`}>
              <h3 className={`text-sm font-semibold mb-4 ${isDark ? "text-white" : "text-neutral-900"}`}>Session Summary</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className={`text-xs ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Observations</span>
                  <span className={`text-sm font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}>{observations.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={`text-xs ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Charts</span>
                  <span className={`text-sm font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}>
                    {observations.reduce((sum, obs) => sum + obs.charts.length, 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={`text-xs ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Starred</span>
                  <span className={`text-sm font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}>
                    {observations.filter((o) => o.worth_revisiting).length}
                  </span>
                </div>
              </div>
            </div>

            <div className={`rounded-2xl border p-5 shadow-sm ${isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"}`}>
              <h3 className={`text-sm font-semibold mb-3 ${isDark ? "text-white" : "text-neutral-900"}`}>Session Notes</h3>
              <Textarea
                value={sessionNotes}
                onChange={(e) => setSessionNotes(e.target.value)}
                onBlur={saveSessionNotes}
                placeholder="General observations..."
                className={`resize-none text-sm ${isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-neutral-200"}`}
                rows={4}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Hidden file inputs */}
      <input ref={obsChartInputRef}     type="file" accept="image/*" className="hidden" onChange={handleObsChartFileChange} />
      <input ref={contextChartInputRef} type="file" accept="image/*" className="hidden" onChange={handleContextChartFileChange} />

      {/* Add Observation Modal */}
      {showAddObservation && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className={`rounded-2xl p-6 max-w-md w-full mx-4 ${isDark ? "bg-zinc-950 border border-zinc-800" : "bg-white"}`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className={`text-lg font-semibold ${isDark ? "text-white" : "text-neutral-900"}`}>Add Observation</h3>
              <button onClick={() => setShowAddObservation(false)} className={isDark ? "text-zinc-400" : "text-neutral-400"}>
                <X className="size-5" />
              </button>
            </div>
            <p className={`text-sm mb-6 ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>
              A new observation will be added in edit mode.
            </p>
            <div className="flex gap-3">
              <Button onClick={() => setShowAddObservation(false)} variant="outline" className="flex-1">Cancel</Button>
              <Button onClick={addObservation} className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white" disabled={saving}>
                {saving ? "Adding..." : "Add"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 bg-black/92 flex items-center justify-center z-[100] select-none"
          onClick={() => { if (lbZoom === 1) setLightbox(null); }}
        >
          {/* Top bar: close + zoom controls */}
          <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-5 py-4 z-10" onClick={(e) => e.stopPropagation()}>
            {/* Zoom controls */}
            <div className="flex items-center gap-1 bg-white/8 rounded-lg px-2 py-1">
              <button
                onClick={() => { setLbZoom((z) => { const n = Math.max(z - 0.5, 1); if (n === 1) setLbPan({ x: 0, y: 0 }); return n; }); }}
                className="text-white/60 hover:text-white px-2 py-1 text-lg leading-none transition-colors disabled:opacity-30"
                disabled={lbZoom <= 1}
              >−</button>
              <button
                onClick={() => { setLbZoom(1); setLbPan({ x: 0, y: 0 }); }}
                className="text-white/50 hover:text-white text-xs tabular-nums w-10 text-center transition-colors"
                title="Reset zoom (0)"
              >
                {Math.round(lbZoom * 100)}%
              </button>
              <button
                onClick={() => setLbZoom((z) => Math.min(z + 0.5, 5))}
                className="text-white/60 hover:text-white px-2 py-1 text-lg leading-none transition-colors disabled:opacity-30"
                disabled={lbZoom >= 5}
              >+</button>
            </div>

            {/* Close */}
            <button
              className="text-white/50 hover:text-white transition-colors p-2"
              onClick={() => setLightbox(null)}
            >
              <X className="size-6" />
            </button>
          </div>

          {/* Prev */}
          {lightbox.images.length > 1 && (
            <button
              className="absolute left-5 top-1/2 -translate-y-1/2 text-white/50 hover:text-white transition-colors p-3 rounded-full bg-white/5 hover:bg-white/10 z-10"
              onClick={(e) => {
                e.stopPropagation();
                setLightbox((prev) => prev ? { ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length } : null);
              }}
            >
              <ChevronLeft className="size-6" />
            </button>
          )}

          {/* Next */}
          {lightbox.images.length > 1 && (
            <button
              className="absolute right-5 top-1/2 -translate-y-1/2 text-white/50 hover:text-white transition-colors p-3 rounded-full bg-white/5 hover:bg-white/10 z-10"
              onClick={(e) => {
                e.stopPropagation();
                setLightbox((prev) => prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null);
              }}
            >
              <ChevronRight className="size-6" />
            </button>
          )}

          {/* Zoomable / pannable image area */}
          <div
            className="flex items-center justify-center w-full h-full overflow-hidden"
            style={{ cursor: lbZoom > 1 ? (lbDragRef.current ? "grabbing" : "grab") : "zoom-in" }}
            onClick={(e) => {
              e.stopPropagation();
              if (lbZoom === 1) {
                setLbZoom(2);
              }
            }}
            onWheel={(e) => {
              e.stopPropagation();
              const delta = e.deltaY < 0 ? 0.25 : -0.25;
              setLbZoom((z) => {
                const next = Math.min(Math.max(z + delta, 1), 5);
                if (next === 1) setLbPan({ x: 0, y: 0 });
                return next;
              });
            }}
            onMouseDown={(e) => {
              if (lbZoom <= 1) return;
              e.preventDefault();
              lbDragRef.current = { startX: e.clientX, startY: e.clientY, panX: lbPan.x, panY: lbPan.y };
            }}
            onMouseMove={(e) => {
              if (!lbDragRef.current) return;
              const dx = e.clientX - lbDragRef.current.startX;
              const dy = e.clientY - lbDragRef.current.startY;
              setLbPan({ x: lbDragRef.current.panX + dx, y: lbDragRef.current.panY + dy });
            }}
            onMouseUp={() => { lbDragRef.current = null; }}
            onMouseLeave={() => { lbDragRef.current = null; }}
          >
            <img
              ref={lbImgRef}
              src={lightbox.images[lightbox.index].url}
              alt={lightbox.images[lightbox.index].label}
              draggable={false}
              style={{
                transform: `scale(${lbZoom}) translate(${lbPan.x / lbZoom}px, ${lbPan.y / lbZoom}px)`,
                transition: lbDragRef.current ? "none" : "transform 0.15s ease",
                maxHeight: "88vh",
                maxWidth: "90vw",
              }}
              className="object-contain rounded-lg shadow-2xl"
            />
          </div>

          {/* Bottom bar: label + dots */}
          <div className="absolute bottom-0 left-0 right-0 flex flex-col items-center pb-5 gap-2 z-10 pointer-events-none">
            <div className="flex items-center gap-3">
              <span className="text-white/60 text-sm font-medium">
                {lightbox.images[lightbox.index].label}
              </span>
              {lightbox.images.length > 1 && (
                <span className="text-white/30 text-xs">
                  {lightbox.index + 1} / {lightbox.images.length}
                </span>
              )}
            </div>
            {lightbox.images.length > 1 && (
              <div className="flex gap-1.5 pointer-events-auto">
                {lightbox.images.map((_, i) => (
                  <button
                    key={i}
                    onClick={(e) => { e.stopPropagation(); setLightbox((prev) => prev ? { ...prev, index: i } : null); }}
                    className={`size-1.5 rounded-full transition-colors ${i === lightbox.index ? "bg-white" : "bg-white/25 hover:bg-white/50"}`}
                  />
                ))}
              </div>
            )}
            <p className="text-white/20 text-xs">Scroll to zoom · Drag to pan · 0 to reset</p>
          </div>
        </div>
      )}
    </div>
  );
}
