import { useState, useRef, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router";
import {
  TrendingUp,
  TrendingDown,
  ChevronDown,
  ChevronUp,
  Eye,
  Download,
  Upload,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  X as XIcon,
  Search,
  RotateCcw,
  Filter,
  Check,
  Plus,
  ExternalLink,
} from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { useTrades, Trade } from "../hooks/useTrades";
import { useSettings } from "../hooks/useSettings";
import { useTradingPhases } from "../hooks/useTradingPhases";
import { usePsychologySettings } from "../hooks/usePsychologySettings";
import { useTheme } from "../hooks/useTheme";
import { useAuth } from "../contexts/AuthContext";
import { calculatePnL } from "../utils/tradeCalculations";
import { getAllEmotions } from "../utils/emotionLookup";
import {
  CSVValidationDialog,
  ValidationError,
  CSVValidationResult,
} from "./CSVValidationDialog";

const formatModalDate = (timestamp: string) => {
  const date = new Date(timestamp);
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatModalCurrency = (value: number) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(value);
};

const formatIndianNumber = (num: number): string => {
  const numStr = Math.abs(num).toFixed(0);
  const lastThree = numStr.substring(numStr.length - 3);
  const otherNumbers = numStr.substring(0, numStr.length - 3);
  if (otherNumbers !== "") {
    return otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + lastThree;
  }
  return lastThree;
};

interface TradeReviewModalProps {
  trade: Trade;
  tradeNumber?: number;
  prevTrade: Trade | null;
  nextTrade: Trade | null;
  onSelectTrade: (id: string | null) => void;
  onUpdateTrade: (id: string, updated: Trade) => Promise<void>;
  isDark: boolean;
  isLightboxOpen: boolean;
  onOpenLightbox: (images: { url: string; label: string }[], index: number) => void;
  moneyness: string;
  durationFormatted: string;
  premiumCaptured: number | null;
  phaseType?: string;
  phaseLabel?: string;
  setupOptions: string[];
  entryEmotionOptions: string[];
  inTradeEmotionOptions: string[];
  exitEmotionOptions: string[];
  postExitEmotionOptions: string[];
}

function TradeReviewModal({
  trade,
  tradeNumber,
  prevTrade,
  nextTrade,
  onSelectTrade,
  onUpdateTrade,
  isDark,
  isLightboxOpen,
  onOpenLightbox,
  moneyness,
  durationFormatted,
  premiumCaptured,
  phaseType,
  phaseLabel,
  setupOptions,
  entryEmotionOptions,
  inTradeEmotionOptions,
  exitEmotionOptions,
  postExitEmotionOptions,
}: TradeReviewModalProps) {
  const pnl = calculatePnL(trade);

  const qty =
    trade.quantity ||
    (trade.lotSize && trade.lotUnitSize ? trade.lotSize * trade.lotUnitSize : 0);
  const capitalDeployed =
    trade.totalInvested && trade.totalInvested > 0
      ? trade.totalInvested
      : qty > 0
        ? trade.entryPremium * qty
        : null;
  const roiPercent =
    pnl !== undefined && capitalDeployed && capitalDeployed > 0
      ? (pnl / capitalDeployed) * 100
      : null;

  const [setup, setSetup] = useState(trade.setup || "");
  const [tradeBasedOn, setTradeBasedOn] = useState(trade.tradeBasedOn || "");
  const [exitReason, setExitReason] = useState(trade.exitReason || "");
  const [earlyExit, setEarlyExit] = useState(Boolean(trade.earlyExit));
  const [slModified, setSlModified] = useState(Boolean(trade.slModified));
  const [modifiedSL, setModifiedSL] = useState(trade.modifiedSL || "");
  const [slModificationReason, setSlModificationReason] = useState(
    trade.slModificationReason || trade.modifiedSLReason || "",
  );
  const [isTrailingSL, setIsTrailingSL] = useState(Boolean(trade.isTrailingSL));

  const [isPlanned, setIsPlanned] = useState(Boolean(trade.isPlanned));
  const [planAction, setPlanAction] = useState<"buy" | "sell">(
    trade.planAction || trade.action || "buy",
  );
  const [planEntryPrice, setPlanEntryPrice] = useState(
    trade.planEntryPrice !== undefined && trade.planEntryPrice !== null
      ? String(trade.planEntryPrice)
      : "",
  );
  const [planExitPrice, setPlanExitPrice] = useState(
    trade.planExitPrice !== undefined && trade.planExitPrice !== null
      ? String(trade.planExitPrice)
      : "",
  );
  const [planStopLoss, setPlanStopLoss] = useState(
    trade.planStopLoss !== undefined && trade.planStopLoss !== null
      ? String(trade.planStopLoss)
      : "",
  );
  const [planLotSize, setPlanLotSize] = useState(
    trade.planLotSize !== undefined && trade.planLotSize !== null
      ? String(trade.planLotSize)
      : "",
  );
  const [planLotUnitSize, setPlanLotUnitSize] = useState(
    trade.planLotUnitSize
      ? String(trade.planLotUnitSize)
      : trade.lotUnitSize
        ? String(trade.lotUnitSize)
        : "65",
  );

  const [entryEmotions, setEntryEmotions] = useState(trade.entryEmotions || "");
  const [entryEmotionNotes, setEntryEmotionNotes] = useState(trade.entryEmotionNotes || "");
  const [inTradeEmotions, setInTradeEmotions] = useState(trade.inTradeEmotions || "");
  const [inTradeEmotionNotes, setInTradeEmotionNotes] = useState(trade.inTradeEmotionNotes || "");
  const [exitEmotions, setExitEmotions] = useState(trade.exitEmotions || "");
  const [exitEmotionNotes, setExitEmotionNotes] = useState(trade.exitEmotionNotes || "");
  const [postExitEmotions, setPostExitEmotions] = useState(trade.postExitEmotions || "");
  const [postExitEmotionNotes, setPostExitEmotionNotes] = useState(
    trade.postExitEmotionNotes || "",
  );

  const [symbolChart, setSymbolChart] = useState(trade.symbolChart || "");
  const [giftNiftyChart, setGiftNiftyChart] = useState(trade.giftNiftyChart || "");
  const [callChart, setCallChart] = useState(trade.callChart || "");
  const [putChart, setPutChart] = useState(trade.putChart || "");
  const pasteChartTargetRef = useRef<"symbol" | "gift" | "call" | "put" | null>(null);

  const [notes, setNotes] = useState(trade.notes || "");
  const [isSaving, setIsSaving] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const handleChartUpload = (
    file: File,
    chartType: "symbol" | "gift" | "call" | "put",
  ) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      if (chartType === "symbol") setSymbolChart(base64String);
      else if (chartType === "gift") setGiftNiftyChart(base64String);
      else if (chartType === "call") setCallChart(base64String);
      else if (chartType === "put") setPutChart(base64String);
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const target = pasteChartTargetRef.current;
      if (!target) return;
      const items = Array.from(e.clipboardData?.items ?? []);
      const imageItem = items.find((i) => i.type.startsWith("image/"));
      if (!imageItem) return;
      const file = imageItem.getAsFile();
      if (file) handleChartUpload(file, target);
    };
    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, []);

  useEffect(() => {
    setSetup(trade.setup || "");
    setTradeBasedOn(trade.tradeBasedOn || "");
    setExitReason(trade.exitReason || "");
    setEarlyExit(Boolean(trade.earlyExit));
    setSlModified(Boolean(trade.slModified));
    setModifiedSL(trade.modifiedSL || "");
    setSlModificationReason(trade.slModificationReason || trade.modifiedSLReason || "");
    setIsTrailingSL(Boolean(trade.isTrailingSL));
    setIsPlanned(Boolean(trade.isPlanned));
    setPlanAction(trade.planAction || trade.action || "buy");
    setPlanEntryPrice(
      trade.planEntryPrice !== undefined && trade.planEntryPrice !== null
        ? String(trade.planEntryPrice)
        : "",
    );
    setPlanExitPrice(
      trade.planExitPrice !== undefined && trade.planExitPrice !== null
        ? String(trade.planExitPrice)
        : "",
    );
    setPlanStopLoss(
      trade.planStopLoss !== undefined && trade.planStopLoss !== null
        ? String(trade.planStopLoss)
        : "",
    );
    setPlanLotSize(
      trade.planLotSize !== undefined && trade.planLotSize !== null
        ? String(trade.planLotSize)
        : "",
    );
    setPlanLotUnitSize(
      trade.planLotUnitSize
        ? String(trade.planLotUnitSize)
        : trade.lotUnitSize
          ? String(trade.lotUnitSize)
          : "65",
    );
    setEntryEmotions(trade.entryEmotions || "");
    setEntryEmotionNotes(trade.entryEmotionNotes || "");
    setInTradeEmotions(trade.inTradeEmotions || "");
    setInTradeEmotionNotes(trade.inTradeEmotionNotes || "");
    setExitEmotions(trade.exitEmotions || "");
    setExitEmotionNotes(trade.exitEmotionNotes || "");
    setPostExitEmotions(trade.postExitEmotions || "");
    setPostExitEmotionNotes(trade.postExitEmotionNotes || "");
    setSymbolChart(trade.symbolChart || "");
    setGiftNiftyChart(trade.giftNiftyChart || "");
    setCallChart(trade.callChart || "");
    setPutChart(trade.putChart || "");
    setNotes(trade.notes || "");
    setSavedFeedback(false);
  }, [trade.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isLightboxOpen) {
        onSelectTrade(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isLightboxOpen, onSelectTrade]);

  const parseOptNum = (v: string): number | undefined => {
    const n = parseFloat(v);
    return isNaN(n) ? undefined : n;
  };

  const parsedPlanEntry = parseOptNum(planEntryPrice);
  const parsedPlanExit = parseOptNum(planExitPrice);
  const parsedPlanSL = parseOptNum(planStopLoss);
  const parsedPlanLots = parseOptNum(planLotSize);
  const parsedPlanLotUnit = parseOptNum(planLotUnitSize);
  const computedPlanQty =
    parsedPlanLots !== undefined && parsedPlanLotUnit !== undefined
      ? parsedPlanLots * parsedPlanLotUnit
      : undefined;
  const computedPlannedCapital =
    parsedPlanEntry !== undefined && computedPlanQty !== undefined
      ? parsedPlanEntry * computedPlanQty
      : undefined;

  const plannedRRInfo = (() => {
    if (
      parsedPlanEntry === undefined ||
      parsedPlanExit === undefined ||
      parsedPlanSL === undefined
    ) {
      return null;
    }
    const rew =
      planAction === "buy"
        ? parsedPlanExit - parsedPlanEntry
        : parsedPlanEntry - parsedPlanExit;
    const risk =
      planAction === "buy"
        ? parsedPlanEntry - parsedPlanSL
        : parsedPlanSL - parsedPlanEntry;
    if (risk <= 0) return { error: "Invalid SL" };
    if (rew <= 0) return { error: "Invalid Target" };
    return { ratio: rew / risk, risk, rew };
  })();

  const actualRiskInfo = (() => {
    const entry = trade.entryPremium;
    const exitVal = trade.exitPremium !== undefined ? trade.exitPremium : null;
    const stopVal = parsedPlanSL !== undefined ? parsedPlanSL : null;
    const actualReward =
      exitVal !== null
        ? trade.action === "buy"
          ? exitVal - entry
          : entry - exitVal
        : null;
    const actualRisk =
      stopVal !== null
        ? trade.action === "buy"
          ? entry - stopVal
          : stopVal - entry
        : null;
    const actualRR =
      actualRisk && actualRisk > 0 && actualReward !== null
        ? actualReward / actualRisk
        : null;
    return { actualRisk, actualReward, actualRR };
  })();

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setSavedFeedback(false);
    try {
      await onUpdateTrade(trade.id, {
        ...trade,
        setup: setup.trim(),
        tradeBasedOn: tradeBasedOn.trim(),
        exitReason: exitReason.trim(),
        earlyExit,
        slModified,
        modifiedSL: slModified ? modifiedSL.trim() : "",
        slModificationReason: slModified ? slModificationReason.trim() : "",
        isTrailingSL,
        isPlanned,
        planAction: isPlanned ? planAction : undefined,
        planEntryPrice: isPlanned ? parsedPlanEntry : undefined,
        planExitPrice: isPlanned ? parsedPlanExit : undefined,
        planStopLoss: isPlanned ? parsedPlanSL : undefined,
        planLotSize: isPlanned ? parsedPlanLots : undefined,
        planLotUnitSize: isPlanned ? parsedPlanLotUnit : undefined,
        planQuantity: isPlanned ? computedPlanQty : undefined,
        entryEmotions,
        entryEmotionNotes,
        inTradeEmotions,
        inTradeEmotionNotes,
        exitEmotions,
        exitEmotionNotes,
        postExitEmotions,
        postExitEmotionNotes,
        symbolChart: symbolChart || undefined,
        giftNiftyChart: giftNiftyChart || undefined,
        callChart: callChart || undefined,
        putChart: putChart || undefined,
        notes,
      });
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2500);
    } catch (err) {
      console.error("Failed to save trade review:", err);
      alert("❌ Failed to save trade review. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const mergeWithCurrent = (stageList: string[], currentVal: string) => {
    if (currentVal && !stageList.includes(currentVal)) {
      return [currentVal, ...stageList];
    }
    return stageList;
  };

  const entryOptions = mergeWithCurrent(entryEmotionOptions, entryEmotions);
  const inTradeOptions = mergeWithCurrent(inTradeEmotionOptions, inTradeEmotions);
  const exitOptions = mergeWithCurrent(exitEmotionOptions, exitEmotions);
  const postExitOptions = mergeWithCurrent(postExitEmotionOptions, postExitEmotions);

  const openModalLightbox = (clickedKey: "symbol" | "gift" | "call" | "put") => {
    const slots: { key: "symbol" | "gift" | "call" | "put"; label: string; url: string | null }[] = [
      { key: "symbol", label: "Symbol Chart", url: symbolChart || null },
      { key: "gift", label: "Gift Nifty Chart", url: giftNiftyChart || null },
      { key: "call", label: "Call Option Chart", url: callChart || null },
      { key: "put", label: "Put Option Chart", url: putChart || null },
    ];
    const imgs = slots.filter((s) => s.url).map((s) => ({ url: s.url!, label: s.label }));
    const idx = imgs.findIndex(
      (img) => img.label === slots.find((s) => s.key === clickedKey)?.label,
    );
    if (imgs.length > 0) {
      onOpenLightbox(imgs, idx >= 0 ? idx : 0);
    }
  };

  const inputClass = `w-full px-2.5 py-1.5 text-xs rounded-lg border outline-none transition-colors ${
    isDark
      ? "bg-zinc-950 border-zinc-700 text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-500"
      : "bg-white border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400"
  }`;

  const labelClass = `text-[11px] font-medium block mb-1 ${
    isDark ? "text-zinc-300" : "text-neutral-600"
  }`;

  const sectionHeaderClass = `text-[11px] font-semibold uppercase tracking-wider ${
    isDark ? "text-zinc-200" : "text-neutral-700"
  }`;

  const sectionCardClass = `rounded-xl border p-4 space-y-3 ${
    isDark ? "bg-zinc-900/90 border-zinc-800" : "bg-neutral-50/70 border-neutral-200/80"
  }`;

  return (
    <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 md:p-6">
      <div
        className={`w-full max-w-4xl max-h-[90vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${
          isDark
            ? "bg-[#0F0F10] border-zinc-800 text-zinc-100"
            : "bg-white border-neutral-200 text-neutral-900"
        }`}
      >
        <div
          className={`px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-2 ${
            isDark ? "bg-zinc-950 border-zinc-800" : "bg-neutral-50 border-neutral-200"
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`font-mono text-xs font-semibold ${
                isDark ? "text-zinc-400" : "text-neutral-500"
              }`}
            >
              #{tradeNumber}
            </span>
            <span className="text-sm font-bold">{formatModalDate(trade.timestamp)}</span>
            <Badge
              variant="outline"
              className={`text-xs ${
                trade.optionType === "call"
                  ? "bg-green-50 border-green-200 text-green-700"
                  : "bg-red-50 border-red-200 text-red-700"
              }`}
            >
              {trade.strikePrice} {trade.optionType.toUpperCase()}
            </Badge>
            <Badge
              variant="outline"
              className={`text-xs ${
                moneyness.includes("ITM")
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                  : moneyness === "ATM"
                    ? "bg-amber-50 border-amber-200 text-amber-700"
                    : "bg-red-50 border-red-200 text-red-700"
              }`}
            >
              {moneyness}
            </Badge>
            <Badge
              variant="outline"
              className={`text-xs ${
                trade.action === "buy"
                  ? "bg-blue-50 border-blue-200 text-blue-700"
                  : "bg-purple-50 border-purple-200 text-purple-700"
              }`}
            >
              {trade.action.toUpperCase()}
            </Badge>
            {(phaseLabel || phaseType) && (
              <Badge
                variant="outline"
                className={`text-xs ${
                  phaseType === "Paper"
                    ? "bg-amber-50 border-amber-200 text-amber-700"
                    : "bg-emerald-50 border-emerald-200 text-emerald-700"
                }`}
              >
                {phaseLabel || phaseType}
              </Badge>
            )}
            <Badge
              variant="outline"
              className={`text-xs ${
                pnl === undefined
                  ? "bg-neutral-50 border-neutral-200 text-neutral-600"
                  : pnl >= 0
                    ? "bg-green-50 border-green-200 text-green-700"
                    : "bg-red-50 border-red-200 text-red-700"
              }`}
            >
              {pnl === undefined ? "Open" : pnl >= 0 ? "Win" : "Loss"}
            </Badge>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!prevTrade}
              onClick={() => prevTrade && onSelectTrade(prevTrade.id)}
              title="Previous Trade"
              className="h-7 w-7 p-0"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!nextTrade}
              onClick={() => nextTrade && onSelectTrade(nextTrade.id)}
              title="Next Trade"
              className="h-7 w-7 p-0"
            >
              <ChevronRight className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onSelectTrade(null)}
              title="Close (Esc)"
              className="h-7 w-7 p-0 ml-1"
            >
              <XIcon className="size-4" />
            </Button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className={sectionCardClass}>
            <div className="flex items-center justify-between">
              <span className={sectionHeaderClass}>Execution Snapshot (Auto-Logged)</span>
              <span
                className={`text-[11px] font-mono ${
                  isDark ? "text-zinc-300" : "text-neutral-600"
                }`}
              >
                {trade.entryTime || "—"} → {trade.exitTime || "—"} ({durationFormatted})
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pt-1">
              <div>
                <span className={labelClass}>Entry → Exit ₹</span>
                <p className="text-xs font-semibold tabular-nums">
                  ₹{trade.entryPremium.toFixed(2)} →{" "}
                  {trade.exitPremium ? `₹${trade.exitPremium.toFixed(2)}` : "Open"}
                </p>
              </div>
              <div>
                <span className={labelClass}>Points Captured</span>
                <p className="text-xs font-semibold tabular-nums">
                  {premiumCaptured !== null
                    ? `${premiumCaptured >= 0 ? "+" : ""}${premiumCaptured.toFixed(2)} pts`
                    : "—"}
                </p>
              </div>
              <div>
                <span className={labelClass}>Size (Lots / Qty)</span>
                <p className="text-xs font-semibold tabular-nums">
                  {trade.lotSize || "—"} {qty > 0 ? `(${qty} qty)` : ""}
                </p>
              </div>
              <div>
                <span className={labelClass}>Capital Deployed</span>
                <p className="text-xs font-semibold tabular-nums">
                  {capitalDeployed !== null ? formatModalCurrency(capitalDeployed) : "—"}
                </p>
              </div>
              <div>
                <span className={labelClass}>P&L & ROI %</span>
                <p
                  className={`text-xs font-bold tabular-nums ${
                    pnl === undefined
                      ? "text-neutral-400"
                      : pnl >= 0
                        ? "text-emerald-400"
                        : "text-red-400"
                  }`}
                >
                  {pnl !== undefined
                    ? `${pnl >= 0 ? "+" : ""}${formatModalCurrency(pnl)}`
                    : "Open"}
                  {roiPercent !== null && (
                    <span className="ml-1 font-semibold">
                      ({roiPercent >= 0 ? "+" : ""}
                      {roiPercent.toFixed(1)}%)
                    </span>
                  )}
                </p>
              </div>
              <div>
                <span className={labelClass}>Spot Price</span>
                <p className="text-xs font-semibold tabular-nums">
                  {trade.symbolPrice ? `₹${trade.symbolPrice}` : "—"}
                </p>
              </div>
            </div>
          </div>

          <div className={sectionCardClass}>
            <span className={`${sectionHeaderClass} block`}>Trade Context & Management</span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelClass}>Setup / Strategy</label>
                <input
                  type="text"
                  list={`modal-setup-${trade.id}`}
                  value={setup}
                  onChange={(e) => setSetup(e.target.value)}
                  placeholder="Select or type setup..."
                  className={inputClass}
                />
                <datalist id={`modal-setup-${trade.id}`}>
                  {setupOptions.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className={labelClass}>Reason for Exit</label>
                <input
                  type="text"
                  list={`modal-exit-${trade.id}`}
                  value={exitReason}
                  onChange={(e) => setExitReason(e.target.value)}
                  placeholder="Target Hit, SL Hit..."
                  className={inputClass}
                />
                <datalist id={`modal-exit-${trade.id}`}>
                  <option value="Target Hit" />
                  <option value="SL Hit" />
                  <option value="Manual Exit" />
                  <option value="Trailing SL" />
                  <option value="Auto Square-off" />
                </datalist>
              </div>

              <div>
                <label className={labelClass}>Based On</label>
                <input
                  type="text"
                  value={tradeBasedOn}
                  onChange={(e) => setTradeBasedOn(e.target.value)}
                  placeholder="e.g., Nifty"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-1">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={earlyExit}
                  onChange={(e) => setEarlyExit(e.target.checked)}
                  className="rounded accent-blue-500"
                />
                <span>Early Exit</span>
              </label>

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={slModified}
                  onChange={(e) => setSlModified(e.target.checked)}
                  className="rounded accent-blue-500"
                />
                <span>Was SL Modified?</span>
              </label>

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={isTrailingSL}
                  onChange={(e) => setIsTrailingSL(e.target.checked)}
                  className="rounded accent-blue-500"
                />
                <span>Trailing SL</span>
              </label>
            </div>

            {slModified && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className={labelClass}>Modified SL Value</label>
                  <input
                    type="text"
                    value={modifiedSL}
                    onChange={(e) => setModifiedSL(e.target.value)}
                    placeholder="e.g., 180.00"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>SL Modification Reason</label>
                  <input
                    type="text"
                    value={slModificationReason}
                    onChange={(e) => setSlModificationReason(e.target.value)}
                    placeholder="Why was SL moved?"
                    className={inputClass}
                  />
                </div>
              </div>
            )}
          </div>

          <div className={sectionCardClass}>
            <div className="flex items-center justify-between">
              <span className={sectionHeaderClass}>
                Planned Trade, Risk:Reward & Plan vs. Actual
              </span>
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPlanned}
                  onChange={(e) => setIsPlanned(e.target.checked)}
                  className="rounded accent-blue-500"
                />
                <span>Was this a Planned Trade?</span>
              </label>
            </div>

            {isPlanned && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                  <div>
                    <label className={labelClass}>Plan Entry ₹</label>
                    <input
                      type="number"
                      step="0.05"
                      value={planEntryPrice}
                      onChange={(e) => setPlanEntryPrice(e.target.value)}
                      placeholder="150"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Plan Target ₹</label>
                    <input
                      type="number"
                      step="0.05"
                      value={planExitPrice}
                      onChange={(e) => setPlanExitPrice(e.target.value)}
                      placeholder="175"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Plan SL ₹</label>
                    <input
                      type="number"
                      step="0.05"
                      value={planStopLoss}
                      onChange={(e) => setPlanStopLoss(e.target.value)}
                      placeholder="140"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Plan Lots</label>
                    <input
                      type="number"
                      value={planLotSize}
                      onChange={(e) => setPlanLotSize(e.target.value)}
                      placeholder="1"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Plan Lot Size</label>
                    <input
                      type="number"
                      value={planLotUnitSize}
                      onChange={(e) => setPlanLotUnitSize(e.target.value)}
                      placeholder="65"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Plan Action</label>
                    <select
                      value={planAction}
                      onChange={(e) => setPlanAction(e.target.value as "buy" | "sell")}
                      className={inputClass}
                    >
                      <option value="buy">Buy</option>
                      <option value="sell">Sell</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div
                    className={`px-3 py-2 rounded-lg border ${
                      isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"
                    }`}
                  >
                    <span className={labelClass}>Planned Capital</span>
                    <p className="text-xs font-mono font-bold text-blue-400">
                      {computedPlannedCapital !== undefined
                        ? `₹${formatIndianNumber(computedPlannedCapital)}`
                        : "—"}
                    </p>
                  </div>

                  <div
                    className={`px-3 py-2 rounded-lg border ${
                      isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"
                    }`}
                  >
                    <span className={labelClass}>Planned R:R</span>
                    {plannedRRInfo === null ? (
                      <p className="text-xs text-neutral-500">—</p>
                    ) : "error" in plannedRRInfo ? (
                      <p className="text-xs font-medium text-red-400">{plannedRRInfo.error}</p>
                    ) : (
                      <p
                        className={`text-xs font-mono font-bold ${
                          plannedRRInfo.ratio >= 1.5
                            ? "text-emerald-400"
                            : plannedRRInfo.ratio >= 1
                              ? "text-amber-400"
                              : "text-red-400"
                        }`}
                      >
                        1 : {plannedRRInfo.ratio.toFixed(2)}
                      </p>
                    )}
                  </div>

                  <div
                    className={`px-3 py-2 rounded-lg border ${
                      isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"
                    }`}
                  >
                    <span className={labelClass}>Actual Risk</span>
                    <p className="text-xs font-mono font-semibold text-red-400">
                      {actualRiskInfo.actualRisk !== null
                        ? `${actualRiskInfo.actualRisk.toFixed(2)} pts`
                        : "—"}
                    </p>
                  </div>

                  <div
                    className={`px-3 py-2 rounded-lg border ${
                      isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"
                    }`}
                  >
                    <span className={labelClass}>Actual Reward</span>
                    <p
                      className={`text-xs font-mono font-semibold ${
                        actualRiskInfo.actualReward === null
                          ? "text-neutral-500"
                          : actualRiskInfo.actualReward >= 0
                            ? "text-emerald-400"
                            : "text-red-400"
                      }`}
                    >
                      {actualRiskInfo.actualReward !== null
                        ? `${actualRiskInfo.actualReward >= 0 ? "+" : ""}${actualRiskInfo.actualReward.toFixed(2)} pts`
                        : "—"}
                    </p>
                  </div>

                  <div
                    className={`px-3 py-2 rounded-lg border ${
                      isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-neutral-200"
                    }`}
                  >
                    <span className={labelClass}>Actual R:R</span>
                    <p
                      className={`text-xs font-mono font-bold ${
                        actualRiskInfo.actualRR === null
                          ? "text-neutral-500"
                          : actualRiskInfo.actualRR >= 1
                            ? "text-emerald-400"
                            : actualRiskInfo.actualRR > 0
                              ? "text-amber-400"
                              : "text-red-400"
                      }`}
                    >
                      {actualRiskInfo.actualRR !== null
                        ? `1 : ${actualRiskInfo.actualRR.toFixed(2)}`
                        : "—"}
                    </p>
                  </div>
                </div>

                <div
                  className={`grid grid-cols-2 md:grid-cols-4 gap-2.5 p-3 rounded-lg border ${
                    isDark
                      ? "bg-purple-950/15 border-purple-900/40"
                      : "bg-purple-50/60 border-purple-200"
                  }`}
                >
                  <div>
                    <span className={labelClass}>Entry Plan → Actual</span>
                    <div className="flex items-center gap-1.5 font-mono text-xs">
                      <span className={isDark ? "text-zinc-400" : "text-neutral-500"}>
                        {parsedPlanEntry !== undefined ? parsedPlanEntry.toFixed(2) : "—"}
                      </span>
                      <span>→</span>
                      <span className="font-semibold text-blue-400">
                        {trade.entryPremium.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className={labelClass}>Exit Plan → Actual</span>
                    <div className="flex items-center gap-1.5 font-mono text-xs">
                      <span className={isDark ? "text-zinc-400" : "text-neutral-500"}>
                        {parsedPlanExit !== undefined ? parsedPlanExit.toFixed(2) : "—"}
                      </span>
                      <span>→</span>
                      <span className="font-semibold text-blue-400">
                        {trade.exitPremium !== undefined ? trade.exitPremium.toFixed(2) : "—"}
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className={labelClass}>Lots Plan → Actual</span>
                    <div className="flex items-center gap-1.5 font-mono text-xs">
                      <span className={isDark ? "text-zinc-400" : "text-neutral-500"}>
                        {parsedPlanLots !== undefined ? parsedPlanLots : "—"}
                      </span>
                      <span>→</span>
                      <span className="font-semibold text-blue-400">
                        {trade.lotSize !== undefined ? trade.lotSize : "—"}
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className={labelClass}>R:R Plan → Actual</span>
                    <div className="flex items-center gap-1.5 font-mono text-xs">
                      <span className={isDark ? "text-zinc-400" : "text-neutral-500"}>
                        {plannedRRInfo && !("error" in plannedRRInfo)
                          ? `1:${plannedRRInfo.ratio.toFixed(2)}`
                          : "—"}
                      </span>
                      <span>→</span>
                      <span
                        className={`font-semibold ${
                          actualRiskInfo.actualRR === null
                            ? "text-neutral-500"
                            : plannedRRInfo &&
                                !("error" in plannedRRInfo) &&
                                actualRiskInfo.actualRR >= plannedRRInfo.ratio
                              ? "text-emerald-400"
                              : "text-amber-400"
                        }`}
                      >
                        {actualRiskInfo.actualRR !== null
                          ? `1:${actualRiskInfo.actualRR.toFixed(2)}`
                          : "—"}
                      </span>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className={sectionCardClass}>
            <span className={`${sectionHeaderClass} block`}>Trade Psychology</span>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div
                className={`p-3 rounded-lg border space-y-2 ${
                  isDark ? "bg-zinc-950/90 border-zinc-800" : "bg-white border-neutral-200"
                }`}
              >
                <label className="text-xs font-semibold block">Entry</label>
                <select
                  value={entryEmotions}
                  onChange={(e) => setEntryEmotions(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Select emotion...</option>
                  {entryOptions.map((em) => (
                    <option key={em} value={em}>
                      {em}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={entryEmotionNotes}
                  onChange={(e) => setEntryEmotionNotes(e.target.value)}
                  placeholder="Entry emotion notes..."
                  className={inputClass}
                />
              </div>

              <div
                className={`p-3 rounded-lg border space-y-2 ${
                  isDark ? "bg-zinc-950/90 border-zinc-800" : "bg-white border-neutral-200"
                }`}
              >
                <label className="text-xs font-semibold block">In-Trade</label>
                <select
                  value={inTradeEmotions}
                  onChange={(e) => setInTradeEmotions(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Select emotion...</option>
                  {inTradeOptions.map((em) => (
                    <option key={em} value={em}>
                      {em}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={inTradeEmotionNotes}
                  onChange={(e) => setInTradeEmotionNotes(e.target.value)}
                  placeholder="In-trade emotion notes..."
                  className={inputClass}
                />
              </div>

              <div
                className={`p-3 rounded-lg border space-y-2 ${
                  isDark ? "bg-zinc-950/90 border-zinc-800" : "bg-white border-neutral-200"
                }`}
              >
                <label className="text-xs font-semibold block">Exit</label>
                <select
                  value={exitEmotions}
                  onChange={(e) => setExitEmotions(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Select emotion...</option>
                  {exitOptions.map((em) => (
                    <option key={em} value={em}>
                      {em}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={exitEmotionNotes}
                  onChange={(e) => setExitEmotionNotes(e.target.value)}
                  placeholder="Exit emotion notes..."
                  className={inputClass}
                />
              </div>

              <div
                className={`p-3 rounded-lg border space-y-2 ${
                  isDark ? "bg-zinc-950/90 border-zinc-800" : "bg-white border-neutral-200"
                }`}
              >
                <label className="text-xs font-semibold block">Post-Exit</label>
                <select
                  value={postExitEmotions}
                  onChange={(e) => setPostExitEmotions(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Select emotion...</option>
                  {postExitOptions.map((em) => (
                    <option key={em} value={em}>
                      {em}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={postExitEmotionNotes}
                  onChange={(e) => setPostExitEmotionNotes(e.target.value)}
                  placeholder="Post-exit emotion notes..."
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          <div className={sectionCardClass}>
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className={sectionHeaderClass}>Notes</label>
                {(() => {
                  const d = new Date(trade.timestamp || trade.day || "");
                  if (isNaN(d.getTime())) return null;
                  const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
                  return (
                    <a
                      href={`/daily-journal/${ymd}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Open Daily Journal for ${formatModalDate(trade.timestamp)} in a new tab`}
                      className={`inline-flex items-center gap-1 text-[11px] font-medium transition-colors ${
                        isDark
                          ? "text-blue-400 hover:text-blue-300"
                          : "text-blue-600 hover:text-blue-700"
                      } hover:underline`}
                    >
                      <span>Open Daily Journal ({formatModalDate(trade.timestamp)})</span>
                      <ExternalLink className="size-3" />
                    </a>
                  );
                })()}
              </div>
              <textarea
                rows={7}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Trade rationale, market conditions, lessons learned..."
                className={`${inputClass} min-h-[150px] leading-relaxed resize-y`}
              />
            </div>

            <div className="pt-2">
              <span className={`${sectionHeaderClass} block mb-2`}>
                Chart Attachments (Click to Zoom · Hover & Ctrl+V to Paste)
              </span>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {(
                  [
                    {
                      key: "symbol",
                      inputId: `modal-chart-symbol-${trade.id}`,
                      label: "Symbol Chart",
                      url: symbolChart,
                      clear: () => setSymbolChart(""),
                    },
                    {
                      key: "gift",
                      inputId: `modal-chart-gift-${trade.id}`,
                      label: "Gift Nifty Chart",
                      url: giftNiftyChart,
                      clear: () => setGiftNiftyChart(""),
                    },
                    {
                      key: "call",
                      inputId: `modal-chart-call-${trade.id}`,
                      label: "Call Option Chart",
                      url: callChart,
                      clear: () => setCallChart(""),
                    },
                    {
                      key: "put",
                      inputId: `modal-chart-put-${trade.id}`,
                      label: "Put Option Chart",
                      url: putChart,
                      clear: () => setPutChart(""),
                    },
                  ] as const
                ).map((slot) => (
                  <div key={slot.key} className="space-y-1">
                    <p className={labelClass}>{slot.label}</p>
                    {slot.url ? (
                      <div
                        className={`relative group/chart overflow-hidden rounded-lg border ${
                          isDark ? "border-zinc-700" : "border-neutral-200"
                        }`}
                      >
                        <img
                          src={slot.url}
                          alt={slot.label}
                          className="w-full h-28 object-cover cursor-zoom-in hover:opacity-85 transition-opacity"
                          onClick={() => openModalLightbox(slot.key)}
                        />
                        <button
                          type="button"
                          title="Remove Chart"
                          onClick={slot.clear}
                          className="absolute top-1 right-1 bg-black/70 hover:bg-red-600 text-white rounded p-1 transition-colors"
                        >
                          <XIcon className="size-3" />
                        </button>
                      </div>
                    ) : (
                      <div>
                        <input
                          type="file"
                          id={slot.inputId}
                          accept="image/png, image/jpeg, image/jpg"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleChartUpload(file, slot.key);
                          }}
                          className="hidden"
                        />
                        <label
                          htmlFor={slot.inputId}
                          onMouseEnter={() => {
                            pasteChartTargetRef.current = slot.key;
                          }}
                          onMouseLeave={() => {
                            pasteChartTargetRef.current = null;
                          }}
                          className={`flex flex-col items-center justify-center h-28 rounded-lg border-2 border-dashed cursor-pointer transition-colors ${
                            isDark
                              ? "border-zinc-700 bg-zinc-950 hover:border-blue-500 hover:bg-zinc-900"
                              : "border-neutral-300 bg-white hover:border-blue-400 hover:bg-blue-50/30"
                          }`}
                        >
                          <Plus
                            className={`size-4 mb-1 ${
                              isDark ? "text-zinc-400" : "text-neutral-400"
                            }`}
                          />
                          <span
                            className={`text-[11px] ${
                              isDark ? "text-zinc-300" : "text-neutral-500"
                            }`}
                          >
                            Upload Chart
                          </span>
                          <span
                            className={`text-[10px] mt-0.5 ${
                              isDark ? "text-zinc-500" : "text-neutral-400"
                            }`}
                          >
                            or Ctrl+V to paste
                          </span>
                        </label>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div
          className={`px-5 py-3 border-t flex items-center justify-between ${
            isDark ? "bg-zinc-950 border-zinc-800" : "bg-neutral-50 border-neutral-200"
          }`}
        >
          <span className="text-xs text-emerald-400 font-medium">
            {savedFeedback ? "✓ Saved to journal" : ""}
          </span>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onSelectTrade(null)}
            >
              Close
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={isSaving}
              className={
                isDark
                  ? "bg-zinc-100 text-black hover:bg-white"
                  : "bg-black text-white hover:bg-neutral-800"
              }
            >
              <Check className="size-3.5 mr-1.5" />
              {isSaving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TradeHistory() {
  const { user, loading, isReady } = useAuth();
  const {
    trades: allTrades,
    loadTrades,
    updateTrade,
    deleteTrade,
    bulkAddTrades,
  } = useTrades();

  const { settings } = useSettings();
  const { phases, loadPhases } = useTradingPhases();
  const {
    entries: psychologyEntries,
    loadEntries: loadPsychologyEntries,
  } = usePsychologySettings();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const isDark = theme === "dark";

  useEffect(() => {
    if (!loading && user && isReady) {
      loadTrades();
      loadPhases();
      loadPsychologyEntries();
    }
  }, [user, loading, isReady]);

  const entryEmotionOptions = useMemo(
    () => getAllEmotions("entry").map((e: any) => e.type),
    [psychologyEntries],
  );
  const inTradeEmotionOptions = useMemo(
    () => getAllEmotions("inTrade").map((e: any) => e.type),
    [psychologyEntries],
  );
  const exitEmotionOptions = useMemo(
    () => getAllEmotions("exit").map((e: any) => e.type),
    [psychologyEntries],
  );
  const postExitEmotionOptions = useMemo(
    () => getAllEmotions("postExit").map((e: any) => e.type),
    [psychologyEntries],
  );

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const TRADES_PER_PAGE = 10;

  const trades = useMemo(
    () =>
      allTrades.filter(
        (t) =>
          t.symbol?.toUpperCase() === "NIFTY" ||
          (t.instrument?.toUpperCase().includes("NIFTY") &&
            !t.instrument?.toUpperCase().includes("BANK") &&
            !t.instrument?.toUpperCase().includes("FINN") &&
            !t.instrument?.toUpperCase().includes("MIDCP")),
      ),
    [allTrades],
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState<"all" | "today" | "week" | "month">("all");
  const [setupFilter, setSetupFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "win" | "loss" | "open">("all");
  const [optionTypeFilter, setOptionTypeFilter] = useState<"all" | "call" | "put">("all");
  const [phaseFilter, setPhaseFilter] = useState<string>("all");

  const uniqueSetups = useMemo(() => {
    const setups = new Set<string>();
    trades.forEach((t) => {
      if (t.setup?.trim()) setups.add(t.setup.trim());
    });
    return Array.from(setups).sort();
  }, [trades]);

  const setupOptions = useMemo(
    () => Array.from(new Set([...(settings?.setups || []), ...uniqueSetups])),
    [settings?.setups, uniqueSetups],
  );

  const filteredTrades = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfToday.getDate() - startOfToday.getDay());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    return trades.filter((t) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch =
          String(t.strikePrice).includes(q) ||
          (t.setup || "").toLowerCase().includes(q) ||
          (t.notes || "").toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }
      if (dateFilter !== "all" && t.timestamp) {
        const tradeDate = new Date(t.timestamp);
        if (dateFilter === "today" && tradeDate < startOfToday) return false;
        if (dateFilter === "week" && tradeDate < startOfWeek) return false;
        if (dateFilter === "month" && tradeDate < startOfMonth) return false;
      }
      if (setupFilter !== "all") {
        if (setupFilter === "untagged" && t.setup?.trim()) return false;
        if (setupFilter !== "untagged" && t.setup?.trim() !== setupFilter) return false;
      }
      if (statusFilter !== "all") {
        const pnl = calculatePnL(t);
        if (statusFilter === "open" && pnl !== undefined) return false;
        if (statusFilter === "win" && (pnl === undefined || pnl < 0)) return false;
        if (statusFilter === "loss" && (pnl === undefined || pnl >= 0)) return false;
      }
      if (optionTypeFilter !== "all" && t.optionType?.toLowerCase() !== optionTypeFilter) {
        return false;
      }
      if (phaseFilter !== "all" && t.phase !== phaseFilter) {
        return false;
      }
      return true;
    });
  }, [trades, searchQuery, dateFilter, setupFilter, statusFilter, optionTypeFilter, phaseFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    dateFilter !== "all" ||
    setupFilter !== "all" ||
    statusFilter !== "all" ||
    optionTypeFilter !== "all" ||
    phaseFilter !== "all";

  type ColKey =
    | "no"
    | "date"
    | "entryTime"
    | "exitTime"
    | "setup"
    | "phaseType"
    | "strike"
    | "moneyness"
    | "action"
    | "lots"
    | "entry"
    | "exit"
    | "duration"
    | "premium"
    | "pnl"
    | "status";

  type SortRule = { key: ColKey; dir: "asc" | "desc" };
  type NumCondition = { op: "between" | "gt" | "lt"; min: string; max: string };
  type DateRangeFilter = {
    mode: "single" | "range";
    start: string | null;
    end: string | null;
  };

  const toLocalDateKey = (ts?: string): string | null => {
    if (!ts) return null;
    const d = new Date(ts);
    if (isNaN(d.getTime())) return null;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const formatShortYMD = (ymd: string): string => {
    const [y, m, d] = ymd.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const [sortRules, setSortRules] = useState<SortRule[]>([]);
  const [colValueFilters, setColValueFilters] = useState<Partial<Record<ColKey, string[]>>>({});
  const [colNumFilters, setColNumFilters] = useState<Partial<Record<ColKey, NumCondition>>>({});
  const [colDateRange, setColDateRange] = useState<DateRangeFilter>({
    mode: "single",
    start: null,
    end: null,
  });
  const [calViewMonth, setCalViewMonth] = useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [calHoverDate, setCalHoverDate] = useState<string | null>(null);
  const [openMenuCol, setOpenMenuCol] = useState<ColKey | null>(null);
  const [menuCoords, setMenuCoords] = useState<{ top: number; left: number } | null>(null);
  const [colMenuSearch, setColMenuSearch] = useState("");
  const colMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (colMenuRef.current && !colMenuRef.current.contains(e.target as Node)) {
        setOpenMenuCol(null);
        setColMenuSearch("");
      }
    };
    const handleScroll = (e: Event) => {
      if (colMenuRef.current && colMenuRef.current.contains(e.target as Node)) return;
      setOpenMenuCol(null);
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, []);

  const hasExcelFilters =
    sortRules.length > 0 ||
    Boolean(colDateRange.start) ||
    Object.values(colValueFilters).some((arr) => arr && arr.length > 0) ||
    Object.values(colNumFilters).some((c) => c && (c.min !== "" || c.max !== ""));

  const resetFilters = () => {
    setSearchQuery("");
    setDateFilter("all");
    setSetupFilter("all");
    setStatusFilter("all");
    setOptionTypeFilter("all");
    setPhaseFilter("all");
    setSortRules([]);
    setColValueFilters({});
    setColNumFilters({});
    setColDateRange({ mode: "single", start: null, end: null });
    setCalHoverDate(null);
    setCurrentPage(1);
  };

  const [expandedSymbols, setExpandedSymbols] = useState<{
    [key: string]: boolean;
  }>({ NIFTY: true });

  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(null);

  const [sortOrder, setSortOrder] = useState<"asc" | "desc" | null>(null);
  const [lightbox, setLightbox] = useState<{ images: { url: string; label: string }[]; index: number } | null>(null);
  const [lbZoom, setLbZoom] = useState(1);
  const [lbPan, setLbPan] = useState({ x: 0, y: 0 });
  const lbDragRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);
  const [showTradeValidation, setShowTradeValidation] = useState(false);
  const [tradeValidationResult, setTradeValidationResult] = useState<CSVValidationResult | null>(null);
  const [pendingTrades, setPendingTrades] = useState<Trade[]>([]);
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => { setLbZoom(1); setLbPan({ x: 0, y: 0 }); }, [lightbox?.index]);

  useEffect(() => {
    if (!lightbox) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
      else if (e.key === "ArrowLeft") setLightbox(prev => prev ? { ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length } : null);
      else if (e.key === "ArrowRight") setLightbox(prev => prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null);
      else if (e.key === "+" || e.key === "=") setLbZoom(z => Math.min(z + 0.5, 5));
      else if (e.key === "-") setLbZoom(z => { const next = Math.max(z - 0.5, 1); if (next === 1) setLbPan({ x: 0, y: 0 }); return next; });
      else if (e.key === "0") { setLbZoom(1); setLbPan({ x: 0, y: 0 }); }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [lightbox]);

  const sortTradesByDateTime = (tradesToSort: Trade[]) => {
    if (!sortOrder) return tradesToSort;

    return [...tradesToSort].sort((a, b) => {
      const getDateTime = (trade: Trade) => {
        const dateStr = trade.timestamp || trade.day || "";
        const timeStr = trade.entryTime || "00:00";

        const convertTo24Hour = (time: string): string => {
          if (time.includes("AM") || time.includes("PM")) {
            const [tStr, period] = time.split(" ");
            let [hours, minutes] = tStr.split(":").map(Number);

            if (period === "PM" && hours !== 12) {
              hours += 12;
            } else if (period === "AM" && hours === 12) {
              hours = 0;
            }

            return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
          }
          return time;
        };

        const time24 = convertTo24Hour(timeStr);
        return `${dateStr} ${time24}`;
      };

      const dateTimeA = getDateTime(a);
      const dateTimeB = getDateTime(b);

      if (sortOrder === "asc") {
        return dateTimeA.localeCompare(dateTimeB);
      } else {
        return dateTimeB.localeCompare(dateTimeA);
      }
    });
  };

  const formatDate = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(value);
  };

  const calculateDuration = (
    entryTime?: string,
    exitTime?: string,
  ): number | null => {
    if (!entryTime || !exitTime) return null;

    try {
      const convertTo24Hour = (time: string): string => {
        if (time.includes("AM") || time.includes("PM")) {
          const [tStr, period] = time.split(" ");
          let [hours, minutes] = tStr.split(":").map(Number);

          if (period === "PM" && hours !== 12) {
            hours += 12;
          } else if (period === "AM" && hours === 12) {
            hours = 0;
          }

          return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
        }
        return time;
      };

      const entry24 = convertTo24Hour(entryTime);
      const exit24 = convertTo24Hour(exitTime);

      const [entryHour, entryMin] = entry24.split(":").map(Number);
      const [exitHour, exitMin] = exit24.split(":").map(Number);

      const entryMinutes = entryHour * 60 + entryMin;
      const exitMinutes = exitHour * 60 + exitMin;

      return exitMinutes - entryMinutes;
    } catch (error) {
      console.error("Error calculating duration:", error);
      return null;
    }
  };

  const formatDuration = (minutes: number | null): string => {
    if (minutes === null) return "—";
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  const calculatePremiumCaptured = (trade: Trade): number | null => {
    if (!trade.exitPremium) return null;

    return trade.action === "buy"
      ? trade.exitPremium - trade.entryPremium
      : trade.entryPremium - trade.exitPremium;
  };

  const calculateMoneyness = (trade: Trade): string => {
    if (!trade.symbolPrice) return "N/A";

    const spotPrice = trade.symbolPrice;
    const strikePrice = trade.strikePrice;

    const strikeIntervals: { [key: string]: number } = {
      NIFTY: 50,
    };

    const interval = strikeIntervals[trade.symbol] || 50;
    const diff = strikePrice - spotPrice;
    const strikeCount = Math.abs(Math.round(diff / interval));

    if (Math.abs(diff) < interval / 2) {
      return "ATM";
    }

    if (trade.optionType === "call") {
      if (diff > 0) {
        return `${strikeCount} OTM`;
      } else {
        return `${strikeCount} ITM`;
      }
    } else {
      if (diff < 0) {
        return `${strikeCount} OTM`;
      } else {
        return `${strikeCount} ITM`;
      }
    }
  };

  const tradeNumberMap = new Map<string, number>();
  const sortedByDate = [...trades].sort((a, b) => {
    const getDateTime = (trade: Trade) => {
      const dateStr = trade.timestamp || trade.day || "";
      const timeStr = trade.entryTime || "00:00";

      const convertTo24Hour = (time: string): string => {
        if (time.includes("AM") || time.includes("PM")) {
          const [tStr, period] = time.split(" ");
          let [hours, minutes] = tStr.split(":").map(Number);

          if (period === "PM" && hours !== 12) {
            hours += 12;
          } else if (period === "AM" && hours === 12) {
            hours = 0;
          }

          return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
        }
        return time;
      };

      const time24 = convertTo24Hour(timeStr);
      return `${dateStr} ${time24}`;
    };

    return getDateTime(a).localeCompare(getDateTime(b));
  });

  sortedByDate.forEach((trade, index) => {
    tradeNumberMap.set(trade.id, index + 1);
  });

  const getPhaseDetails = (phaseId: string | undefined) => {
    if (!phaseId || !phases) return null;
    return phases.find((p) => p.id === phaseId);
  };

  const getColVal = (trade: Trade, key: ColKey): string | number | null => {
    switch (key) {
      case "no":
        return tradeNumberMap.get(trade.id) || 0;
      case "date":
        return formatDate(trade.timestamp);
      case "entryTime":
        return trade.entryTime || "(Blanks)";
      case "exitTime":
        return trade.exitTime || "(Blanks)";
      case "setup":
        return trade.setup?.trim() || "(Blanks)";
      case "phaseType": {
        const pd = getPhaseDetails(trade.phase);
        return pd ? pd.phaseType : "(Blanks)";
      }
      case "strike":
        return `${trade.strikePrice} ${trade.optionType.toUpperCase()}`;
      case "moneyness":
        return calculateMoneyness(trade);
      case "action":
        return trade.action.toUpperCase();
      case "lots":
        return trade.lotSize ?? null;
      case "entry":
        return trade.entryPremium ?? null;
      case "exit":
        return trade.exitPremium ?? null;
      case "duration":
        return calculateDuration(trade.entryTime, trade.exitTime);
      case "premium":
        return calculatePremiumCaptured(trade);
      case "pnl":
        return calculatePnL(trade) ?? null;
      case "status": {
        const pnl = calculatePnL(trade);
        return pnl === undefined ? "Open" : pnl >= 0 ? "Win" : "Loss";
      }
    }
  };

  const columnUniqueValues = useMemo(() => {
    const keys: ColKey[] = [
      "date",
      "entryTime",
      "exitTime",
      "setup",
      "phaseType",
      "strike",
      "moneyness",
      "action",
      "status",
    ];
    const map: Partial<Record<ColKey, string[]>> = {};
    keys.forEach((k) => {
      const set = new Set<string>();
      filteredTrades.forEach((t) => set.add(String(getColVal(t, k))));
      (colValueFilters[k] || []).forEach((v) => set.add(v));
      map[k] = Array.from(set).sort();
    });
    return map;
  }, [filteredTrades, colValueFilters, phases]);

  const tradeDatesSet = useMemo(() => {
    const s = new Set<string>();
    filteredTrades.forEach((t) => {
      const key = toLocalDateKey(t.timestamp || t.day);
      if (key) s.add(key);
    });
    return s;
  }, [filteredTrades]);

  const excelFilteredTrades = useMemo(() => {
    return filteredTrades.filter((t) => {
      if (colDateRange.start) {
        const tKey = toLocalDateKey(t.timestamp || t.day);
        if (!tKey) return false;
        if (colDateRange.mode === "single" || !colDateRange.end) {
          if (tKey !== colDateRange.start) return false;
        } else {
          const [lo, hi] =
            colDateRange.start <= colDateRange.end
              ? [colDateRange.start, colDateRange.end]
              : [colDateRange.end, colDateRange.start];
          if (tKey < lo || tKey > hi) return false;
        }
      }
      for (const [k, allowed] of Object.entries(colValueFilters)) {
        if (allowed && allowed.length > 0) {
          const val = String(getColVal(t, k as ColKey));
          if (!allowed.includes(val)) return false;
        }
      }
      for (const [k, cond] of Object.entries(colNumFilters)) {
        if (!cond || (cond.min === "" && cond.max === "")) continue;
        const raw = getColVal(t, k as ColKey);
        if (typeof raw !== "number") return false;
        const minVal = cond.min !== "" ? parseFloat(cond.min) : -Infinity;
        const maxVal = cond.max !== "" ? parseFloat(cond.max) : Infinity;
        if (cond.op === "between" && (raw < minVal || raw > maxVal)) return false;
        if (cond.op === "gt" && raw <= minVal) return false;
        if (cond.op === "lt" && raw >= maxVal) return false;
      }
      return true;
    });
  }, [filteredTrades, colDateRange, colValueFilters, colNumFilters, phases]);

  const totalPnL = excelFilteredTrades.reduce(
    (sum, trade) => sum + (calculatePnL(trade) || 0),
    0,
  );
  const closedTrades = excelFilteredTrades.filter(
    (t) => calculatePnL(t) !== undefined,
  ).length;
  const openTrades = excelFilteredTrades.length - closedTrades;

  const totalPages = Math.ceil(excelFilteredTrades.length / TRADES_PER_PAGE);

  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    } else if (excelFilteredTrades.length === 0) {
      setCurrentPage(1);
    }
  }, [excelFilteredTrades.length, currentPage, totalPages]);

  const applyMultiSort = (list: Trade[]) => {
    if (sortRules.length === 0) return sortTradesByDateTime(list);

    return [...list].sort((a, b) => {
      for (const rule of sortRules) {
        const dir = rule.dir === "asc" ? 1 : -1;
        if (rule.key === "date") {
          const dA = `${a.timestamp || a.day || ""} ${a.entryTime || "00:00"}`;
          const dB = `${b.timestamp || b.day || ""} ${b.entryTime || "00:00"}`;
          const cmp = dA.localeCompare(dB);
          if (cmp !== 0) return cmp * dir;
          continue;
        }
        const vA = getColVal(a, rule.key);
        const vB = getColVal(b, rule.key);
        if (vA === vB) continue;
        if (vA === null) return 1;
        if (vB === null) return -1;
        if (typeof vA === "number" && typeof vB === "number") {
          return (vA - vB) * dir;
        }
        return String(vA).localeCompare(String(vB)) * dir;
      }
      return 0;
    });
  };

  const setColumnSort = (key: ColKey, dir: "asc" | "desc", append = true) => {
    setSortRules((prev) => {
      const existing = prev.find((r) => r.key === key);
      if (existing) {
        return prev.map((r) => (r.key === key ? { ...r, dir } : r));
      }
      return append ? [...prev, { key, dir }] : [{ key, dir }];
    });
    setCurrentPage(1);
  };

  const removeColumnSort = (key: ColKey) => {
    setSortRules((prev) => prev.filter((r) => r.key !== key));
  };

  const orderedFilteredTrades = useMemo(
    () => applyMultiSort(excelFilteredTrades),
    [excelFilteredTrades, sortRules, sortOrder],
  );

  const startIndex = (currentPage - 1) * TRADES_PER_PAGE;
  const endIndex = startIndex + TRADES_PER_PAGE;
  const paginatedTrades = useMemo(
    () => orderedFilteredTrades.slice(startIndex, endIndex),
    [orderedFilteredTrades, startIndex, endIndex],
  );

  const groupedTrades = paginatedTrades.reduce(
    (acc, trade) => {
      if (!acc[trade.symbol]) {
        acc[trade.symbol] = [];
      }
      acc[trade.symbol].push(trade);
      return acc;
    },
    {} as { [key: string]: Trade[] },
  );

  const symbols = Object.keys(groupedTrades).sort();

  const toggleSymbol = (symbol: string) => {
    setExpandedSymbols((prev) => ({
      ...prev,
      [symbol]: !prev[symbol],
    }));
  };

  const expandAll = () => {
    const allExpanded = Object.fromEntries(symbols.map((s) => [s, true]));
    setExpandedSymbols(allExpanded);
  };

  const collapseAll = () => {
    setExpandedSymbols({});
    setSelectedTradeId(null);
  };

  // Custom CSV Export State & Definitions
  const CSV_EXPORT_GROUPS = [
    {
      group: "Core & Execution",
      cols: [
        { key: "tradeNumber", label: "Trade #" },
        { key: "entryDate", label: "Entry Date" },
        { key: "entryTime", label: "Entry Time" },
        { key: "exitDate", label: "Exit Date" },
        { key: "exitTime", label: "Exit Time" },
        { key: "symbol", label: "Symbol" },
        { key: "optionType", label: "Option Type" },
        { key: "strikePrice", label: "Strike Price" },
        { key: "expiryDate", label: "Expiry Date" },
        { key: "symbolPrice", label: "Spot Price" },
        { key: "action", label: "Action" },
        { key: "quantity", label: "Quantity" },
        { key: "lotSize", label: "Lot Size" },
        { key: "lotUnitSize", label: "Lot Unit Size" },
        { key: "entryPremium", label: "Entry Premium" },
        { key: "entryOrderType", label: "Entry Order Type" },
        { key: "exitPremium", label: "Exit Premium" },
        { key: "exitOrderType", label: "Exit Order Type" },
        { key: "exitReason", label: "Exit Reason" },
        { key: "earlyExit", label: "Early Exit" },
        { key: "totalInvested", label: "Total Invested" },
      ],
    },
    {
      group: "Plan & Risk Management",
      cols: [
        { key: "setup", label: "Setup" },
        { key: "tradeBasedOn", label: "Trade Based On" },
        { key: "isPlanned", label: "Is Planned" },
        { key: "planEntryPrice", label: "Plan Entry" },
        { key: "planExitPrice", label: "Plan Target" },
        { key: "planStopLoss", label: "Plan Stop Loss" },
        { key: "planLotSize", label: "Plan Lot Size" },
        { key: "planQuantity", label: "Plan Quantity" },
        { key: "planAction", label: "Plan Action" },
        { key: "planLotUnitSize", label: "Plan Lot Unit" },
        { key: "slModified", label: "SL Modified" },
        { key: "modifiedSL", label: "Modified SL" },
        { key: "slModificationReason", label: "SL Mod Reason" },
        { key: "isTrailingSL", label: "Trailing SL" },
        { key: "phase", label: "Phase ID" },
        { key: "allowedLotSize", label: "Allowed Lot Size" },
      ],
    },
    {
      group: "Psychology & Notes",
      cols: [
        { key: "entryEmotions", label: "Entry Emotion" },
        { key: "entryEmotionNotes", label: "Entry Emotion Notes" },
        { key: "inTradeEmotions", label: "In-Trade Emotion" },
        { key: "inTradeEmotionNotes", label: "In-Trade Emotion Notes" },
        { key: "exitEmotions", label: "Exit Emotion" },
        { key: "exitEmotionNotes", label: "Exit Emotion Notes" },
        { key: "postExitEmotions", label: "Post-Exit Emotion" },
        { key: "postExitEmotionNotes", label: "Post-Exit Emotion Notes" },
        { key: "notes", label: "Notes" },
      ],
    },
    {
      group: "Charts (Base64 URLs)",
      cols: [
        { key: "symbolChart", label: "Symbol Chart" },
        { key: "giftNiftyChart", label: "Gift Nifty Chart" },
        { key: "callChart", label: "Call Chart" },
        { key: "putChart", label: "Put Chart" },
      ],
    },
    {
      group: "System / IDs",
      cols: [
        { key: "tradeId", label: "Trade ID" },
        { key: "timestamp", label: "Timestamp (ISO)" },
        { key: "assetClass", label: "Asset Class" },
        { key: "instrument", label: "Instrument" },
      ],
    },
  ] as const;

  const ALL_CSV_KEYS = CSV_EXPORT_GROUPS.flatMap((g) => g.cols.map((c) => c.key));
  const CHART_CSV_KEYS = ["symbolChart", "giftNiftyChart", "callChart", "putChart"];
  const DEFAULT_CSV_KEYS = ALL_CSV_KEYS.filter((k) => !CHART_CSV_KEYS.includes(k));

  const [showExportModal, setShowExportModal] = useState(false);
  const [exportRowMode, setExportRowMode] = useState<"range" | "filtered" | "all">("range");
  const [exportDateFrom, setExportDateFrom] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  });
  const [exportDateTo, setExportDateTo] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  });
  const [selectedExportCols, setSelectedExportCols] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("rm_csv_export_cols");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_CSV_KEYS;
  });

  useEffect(() => {
    try {
      localStorage.setItem("rm_csv_export_cols", JSON.stringify(selectedExportCols));
    } catch {}
  }, [selectedExportCols]);

  const rowsToExport = useMemo(() => {
    if (exportRowMode === "all") return trades;
    if (exportRowMode === "filtered") return excelFilteredTrades;
    return trades.filter((t) => {
      const ymd = toLocalDateKey(t.timestamp || t.day);
      if (!ymd) return false;
      if (exportDateFrom && ymd < exportDateFrom) return false;
      if (exportDateTo && ymd > exportDateTo) return false;
      return true;
    });
  }, [trades, excelFilteredTrades, exportRowMode, exportDateFrom, exportDateTo]);

  const getRawCsvFieldValue = (trade: Trade, key: string): string | number => {
    switch (key) {
      case "tradeId":
        return trade.id;
      case "timestamp":
        return trade.timestamp;
      case "tradeNumber":
        return tradeNumberMap.get(trade.id) || "";
      case "entryDate":
        return toLocalDateKey(trade.timestamp || trade.day) || trade.timestamp?.split("T")[0] || "";
      case "entryTime":
        return trade.entryTime || "";
      case "exitDate":
        return trade.exitDate || "";
      case "exitTime":
        return trade.exitTime || "";
      case "assetClass":
        return trade.assetClass || "";
      case "symbol":
        return trade.symbol;
      case "instrument":
        return trade.instrument || "";
      case "optionType":
        return trade.optionType || "";
      case "strikePrice":
        return trade.strikePrice;
      case "expiryDate":
        return trade.expiryDate;
      case "symbolPrice":
        return trade.symbolPrice ?? "";
      case "tradeBasedOn":
        return trade.tradeBasedOn || "";
      case "action":
        return trade.action;
      case "quantity":
        return trade.quantity;
      case "lotSize":
        return trade.lotSize ?? "";
      case "lotUnitSize":
        return trade.lotUnitSize ?? "";
      case "entryPremium":
        return trade.entryPremium;
      case "entryOrderType":
        return trade.entryOrderType || "";
      case "exitPremium":
        return trade.exitPremium ?? "";
      case "exitOrderType":
        return trade.exitOrderType || "";
      case "exitReason":
        return trade.exitReason || "";
      case "earlyExit":
        return trade.earlyExit ? "Yes" : "No";
      case "isPlanned":
        return trade.isPlanned ? "Yes" : "No";
      case "planEntryPrice":
        return trade.planEntryPrice ?? "";
      case "planExitPrice":
        return trade.planExitPrice ?? "";
      case "planStopLoss":
        return trade.planStopLoss ?? "";
      case "planLotSize":
        return trade.planLotSize ?? "";
      case "planQuantity":
        return trade.planQuantity ?? "";
      case "planAction":
        return trade.planAction || "";
      case "planLotUnitSize":
        return trade.planLotUnitSize ?? "";
      case "slModified":
        return trade.slModified ? "Yes" : "No";
      case "modifiedSL":
        return trade.modifiedSL || "";
      case "slModificationReason":
        return trade.slModificationReason || trade.modifiedSLReason || "";
      case "isTrailingSL":
        return trade.isTrailingSL ? "Yes" : "No";
      case "entryEmotions":
        return trade.entryEmotions || "";
      case "entryEmotionNotes":
        return trade.entryEmotionNotes || "";
      case "inTradeEmotions":
        return trade.inTradeEmotions || "";
      case "inTradeEmotionNotes":
        return trade.inTradeEmotionNotes || "";
      case "exitEmotions":
        return trade.exitEmotions || "";
      case "exitEmotionNotes":
        return trade.exitEmotionNotes || "";
      case "postExitEmotions":
        return trade.postExitEmotions || "";
      case "postExitEmotionNotes":
        return trade.postExitEmotionNotes || "";
      case "phase":
        return trade.phase || "";
      case "allowedLotSize":
        return trade.allowedLotSize ?? "";
      case "setup":
        return trade.setup || "";
      case "symbolChart":
        return trade.symbolChart || "";
      case "giftNiftyChart":
        return trade.giftNiftyChart || "";
      case "callChart":
        return trade.callChart || "";
      case "putChart":
        return trade.putChart || "";
      case "totalInvested":
        return trade.totalInvested ?? "";
      case "notes":
        return trade.notes || "";
      default:
        return "";
    }
  };

  const exportToCSV = () => {
    const activeHeaders = ALL_CSV_KEYS.filter((k) => selectedExportCols.includes(k));
    if (activeHeaders.length === 0) {
      alert("Please select at least one column to export.");
      return;
    }
    if (rowsToExport.length === 0) {
      alert("No trades match the selected export range.");
      return;
    }

    const rows = rowsToExport.map((trade) =>
      activeHeaders
        .map((key) => {
          const strVal = String(getRawCsvFieldValue(trade, key));
          if (strVal.includes(",") || strVal.includes('"') || strVal.includes("\n")) {
            return `"${strVal.replace(/"/g, '""')}"`;
          }
          return strVal;
        })
        .join(","),
    );

    const csvContent = [activeHeaders.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    const suffix =
      exportRowMode === "range" && exportDateFrom && exportDateTo
        ? `${exportDateFrom}-to-${exportDateTo}`
        : exportRowMode === "filtered"
          ? "filtered"
          : new Date().toISOString().split("T")[0];
    link.setAttribute("href", url);
    link.setAttribute("download", `trade-history-${suffix}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setShowExportModal(false);
  };

    const handleImportCSV = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const lines = text
          .split("\n")
          .filter((line) => line.trim());

        if (lines.length < 2) {
          alert("CSV file is empty or invalid!");
          return;
        }

        const headers = lines[0]
          .split(",")
          .map((h) => h.trim().replace(/^"|"$/g, ""));

        const errors: ValidationError[] = [];
        const requiredColumns = [
          "symbol",
          "strikePrice",
          "entryPremium",
          "action",
          "optionType",
        ];
        const missingRequired = requiredColumns.filter(
          (col) =>
            !headers.some(
              (h) => h.toLowerCase() === col.toLowerCase(),
            ),
        );

        if (missingRequired.length > 0) {
          errors.push({
            row: 1,
            field: "Headers",
            message: `Missing required columns: ${missingRequired.join(", ")}`,
            severity: "error",
          });
        }

        const newTrades: Trade[] = [];

        for (let i = 1; i < lines.length; i++) {
          const line = lines[i];
          if (!line.trim()) continue;

          const values: string[] = [];
          let current = "";
          let inQuotes = false;

          for (let j = 0; j < line.length; j++) {
            const char = line[j];

            if (char === '"') {
              inQuotes = !inQuotes;
            } else if (char === "," && !inQuotes) {
              values.push(current.trim());
              current = "";
            } else {
              current += char;
            }
          }
          values.push(current.trim());

          const row: any = {};
          headers.forEach((header, index) => {
            row[header] = values[index] || "";
          });

          if (
            row.tradeId &&
            allTrades.some((t) => t.id === row.tradeId)
          ) {
            continue;
          }

          const rowErrors: ValidationError[] = [];
          const rowNumber = i + 1;

          if (!row.symbol || row.symbol.trim() === "") {
            rowErrors.push({
              row: rowNumber,
              field: "symbol",
              message: "Required field is empty",
              severity: "error",
            });
          }
          if (
            !row.strikePrice ||
            isNaN(parseFloat(row.strikePrice))
          ) {
            rowErrors.push({
              row: rowNumber,
              field: "strikePrice",
              message: "Must be a valid number",
              severity: "error",
            });
          }
          if (
            !row.entryPremium ||
            isNaN(parseFloat(row.entryPremium))
          ) {
            rowErrors.push({
              row: rowNumber,
              field: "entryPremium",
              message: "Must be a valid number",
              severity: "error",
            });
          }
          if (
            !row.action ||
            !["buy", "sell"].includes(row.action.toLowerCase())
          ) {
            rowErrors.push({
              row: rowNumber,
              field: "action",
              message: 'Must be either "buy" or "sell"',
              severity: "error",
            });
          }
          if (
            !row.optionType ||
            !["call", "put", "ce", "pe"].includes(
              row.optionType.toLowerCase(),
            )
          ) {
            rowErrors.push({
              row: rowNumber,
              field: "optionType",
              message:
                'Must be either "call"/"CE" or "put"/"PE"',
              severity: "error",
            });
          }
          if (row.quantity && isNaN(parseInt(row.quantity))) {
            rowErrors.push({
              row: rowNumber,
              field: "quantity",
              message: "Must be a valid number",
              severity: "error",
            });
          }

          if (rowErrors.length > 0) {
            errors.push(...rowErrors);
            continue;
          }

          const parseDate = (dateStr: string): string => {
            if (!dateStr)
              return new Date().toISOString().split("T")[0];

            if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
              return dateStr.split("T")[0];
            }

            if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(dateStr)) {
              const [day, month, year] = dateStr.split("-");
              return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
            }

            try {
              const parts = dateStr.split(" ");
              if (parts.length === 3) {
                const day = parts[0].padStart(2, "0");
                const monthMap: { [key: string]: string } = {
                  Jan: "01",
                  Feb: "02",
                  Mar: "03",
                  Apr: "04",
                  May: "05",
                  Jun: "06",
                  Jul: "07",
                  Aug: "08",
                  Sep: "09",
                  Oct: "10",
                  Nov: "11",
                  Dec: "12",
                };
                const month = monthMap[parts[1]];
                const year = parts[2];
                if (month && year) {
                  return `${year}-${month}-${day}`;
                }
              }
            } catch (error) {
              console.error(
                "Error parsing date:",
                dateStr,
                error,
              );
            }

            return new Date().toISOString().split("T")[0];
          };

          const getDayFromDate = (dateStr: string): string => {
            try {
              const date = new Date(dateStr);
              return date.toLocaleDateString("en-US", {
                weekday: "long",
              });
            } catch {
              return "";
            }
          };

          let timestamp = row.timestamp?.trim();
          if (!timestamp || timestamp === "") {
            const entryDate = parseDate(row.entryDate);
            const entryTime = row.entryTime?.trim() || "09:15";
            const timeWithSeconds =
              entryTime.includes(":") &&
              entryTime.split(":").length === 2
                ? `${entryTime}:00`
                : entryTime;
            timestamp = new Date(
              `${entryDate}T${timeWithSeconds}`,
            ).toISOString();
          }

          const day =
            row.day?.trim() || getDayFromDate(timestamp);

          const parseBoolean = (val: string) =>
            val?.trim().toLowerCase() === "yes";

          const parseNumber = (val: string) => {
            const parsed = parseFloat(val);
            return isNaN(parsed) ? undefined : parsed;
          };

          const trade: Trade = {
            id:
              row.tradeId ||
              `trade-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
            timestamp,
            day,
            symbol: row.symbol || "NIFTY",
            optionType:
              (row.optionType?.toLowerCase() as
                | "call"
                | "put") || "call",
            strikePrice: parseFloat(row.strikePrice) || 0,
            expiryDate: parseDate(row.expiryDate),
            tradeBasedOn: row.tradeBasedOn || "",
            action:
              (row.action?.toLowerCase() as "buy" | "sell") ||
              "buy",
            quantity: parseInt(row.quantity) || 0,
            entryPremium: parseFloat(row.entryPremium) || 0,
            exitPremium: parseNumber(row.exitPremium),
            entryTime: row.entryTime || "",
            exitTime: row.exitTime || "",
            exitDate: row.exitDate
              ? parseDate(row.exitDate)
              : "",
            assetClass: row.assetClass || "",
            instrument: row.instrument || "",
            symbolPrice: parseNumber(row.symbolPrice),
            lotSize: parseNumber(row.lotSize),
            lotUnitSize: parseNumber(row.lotUnitSize),
            entryOrderType: row.entryOrderType as
              | "limit"
              | "market"
              | undefined,
            exitOrderType: row.exitOrderType as
              | "limit"
              | "market"
              | undefined,
            exitReason: row.exitReason || "",
            earlyExit: parseBoolean(row.earlyExit),
            isPlanned: parseBoolean(row.isPlanned),
            planEntryPrice: parseNumber(row.planEntryPrice),
            planExitPrice: parseNumber(row.planExitPrice),
            planStopLoss: parseNumber(row.planStopLoss),
            planLotSize: parseNumber(row.planLotSize),
            planQuantity: parseNumber(row.planQuantity),
            planAction: row.planAction as
              | "buy"
              | "sell"
              | undefined,
            planLotUnitSize: parseNumber(row.planLotUnitSize),
            slModified: parseBoolean(row.slModified),
            modifiedSL: row.modifiedSL || "",
            slModificationReason:
              row.slModificationReason || "",
            isTrailingSL: parseBoolean(row.isTrailingSL),
            entryEmotions: row.entryEmotions || "",
            entryEmotionNotes: row.entryEmotionNotes || "",
            inTradeEmotions: row.inTradeEmotions || "",
            inTradeEmotionNotes: row.inTradeEmotionNotes || "",
            exitEmotions: row.exitEmotions || "",
            exitEmotionNotes: row.exitEmotionNotes || "",
            postExitEmotions: row.postExitEmotions || "",
            postExitEmotionNotes:
              row.postExitEmotionNotes || "",
            phase: row.phase || "",
            allowedLotSize: parseNumber(row.allowedLotSize),
            setup: row.setup || "",
            totalInvested: parseNumber(row.totalInvested),
            symbolChart: row.symbolChart || "",
            giftNiftyChart: row.giftNiftyChart || "",
            callChart: row.callChart || "",
            putChart: row.putChart || "",
            notes: row.notes || "",
          };

          newTrades.push(trade);
        }

        const preview = newTrades.slice(0, 5).map((t) => ({
          Symbol: t.symbol,
          Strike: t.strikePrice,
          Type: t.optionType,
          Action: t.action,
          Entry: t.entryPremium,
          Exit: t.exitPremium || "-",
          Date: new Date(t.timestamp).toLocaleDateString(),
        }));

        const result: CSVValidationResult = {
          isValid: errors.length === 0,
          errors,
          warnings: [],
          validRowCount: newTrades.length,
          totalRowCount: lines.length - 1,
          preview,
        };

        setTradeValidationResult(result);
        setPendingTrades(newTrades);
        setShowTradeValidation(true);
      } catch (error) {
        console.error("Error importing CSV:", error);
        alert(
          "❌ Error importing CSV file. Please check the file format and try again.",
        );
      }
    };

    reader.readAsText(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const confirmTradeImport = async () => {
    if (pendingTrades.length === 0 || isImporting) return;

    setIsImporting(true);
    try {
      const importedCount = await bulkAddTrades(pendingTrades);

      setShowTradeValidation(false);
      setPendingTrades([]);

      alert(
        `✅ Successfully imported ${importedCount} trades!`,
      );

      await loadTrades();
    } catch (error) {
      console.error("Error during bulk import:", error);
      alert("❌ Error importing trades. Please try again.");
    } finally {
      setIsImporting(false);
    }
  };

  const TradeRow = ({ trade }: { trade: Trade }) => {
    const moneyness = calculateMoneyness(trade);
    const duration = calculateDuration(
      trade.entryTime,
      trade.exitTime,
    );
    const premiumCaptured = calculatePremiumCaptured(trade);
    const phaseDetails = getPhaseDetails(trade.phase);
    const pnl = calculatePnL(trade);

    const handleEdit = () => {
      navigate(`/journal?edit=${trade.id}`);
    };

    const handleDelete = async () => {
      if (
        confirm(
          `Are you sure you want to delete this trade (${formatDate(trade.timestamp)})?`,
        )
      ) {
        try {
          await deleteTrade(trade.id);
          if (selectedTradeId === trade.id) {
            setSelectedTradeId(null);
          }
        } catch (error) {
          console.error("Error deleting trade:", error);
          alert("Failed to delete trade. Please try again.");
        }
      }
    };

    return (
      <div
        className={`border-b last:border-b-0 ${
          isDark ? "border-zinc-800" : "border-neutral-100"
        }`}
      >
        <div
          className={`min-w-[1440px] grid grid-cols-[50px_100px_80px_80px_140px_85px_105px_80px_70px_60px_80px_80px_65px_95px_115px_75px_100px] gap-2 py-3 px-4 items-center transition-colors ${
            isDark
              ? "hover:bg-zinc-800/40"
              : "hover:bg-neutral-50"
          }`}
        >
          <div className="font-mono text-xs text-neutral-500">
            #{tradeNumberMap.get(trade.id)}
          </div>
          <div
            className={`font-mono text-sm ${isDark ? "text-zinc-300" : "text-neutral-700"}`}
          >
            {formatDate(trade.timestamp)}
          </div>
          <div
            className={`font-mono text-sm ${isDark ? "text-zinc-300" : "text-neutral-700"}`}
          >
            {trade.entryTime || "—"}
          </div>
          <div
            className={`font-mono text-sm ${isDark ? "text-zinc-300" : "text-neutral-700"}`}
          >
            {trade.exitTime || "—"}
          </div>
          <div className="truncate">
            {trade.setup ? (
              <Badge
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  setSetupFilter(trade.setup!);
                  setCurrentPage(1);
                }}
                title={trade.setup}
                className={`text-xs cursor-pointer truncate max-w-[130px] ${
                  isDark
                    ? "bg-zinc-800 border-zinc-700 text-zinc-200 hover:bg-zinc-700"
                    : "bg-neutral-100 border-neutral-300 text-neutral-800 hover:bg-neutral-200"
                }`}
              >
                {trade.setup}
              </Badge>
            ) : (
              <span className="text-xs text-neutral-400">—</span>
            )}
          </div>

          {phaseDetails ? (
            <Badge
              variant="outline"
              className={`text-xs ${phaseDetails.phaseType === "Paper" ? "bg-amber-50 border-amber-200 text-amber-700" : "bg-emerald-50 border-emerald-200 text-emerald-700"}`}
            >
              {phaseDetails.phaseType}
            </Badge>
          ) : (
            <div className="text-xs text-neutral-400">—</div>
          )}

          <Badge
            variant="outline"
            className={`text-xs ${trade.optionType === "call" ? "bg-green-50 border-green-200 text-green-700" : "bg-red-50 border-red-200 text-red-700"}`}
          >
            {trade.strikePrice} {trade.optionType.toUpperCase()}
          </Badge>
          <Badge
            variant="outline"
            className={`text-xs ${moneyness.includes("ITM") ? "bg-emerald-50 border-emerald-200 text-emerald-700" : moneyness === "ATM" ? "bg-amber-50 border-amber-200 text-amber-700" : "bg-red-50 border-red-200 text-red-700"}`}
          >
            {moneyness}
          </Badge>
          <Badge
            variant="outline"
            className={`text-xs ${trade.action === "buy" ? "bg-blue-50 border-blue-200 text-blue-700" : "bg-purple-50 border-purple-200 text-purple-700"}`}
          >
            {trade.action.toUpperCase()}
          </Badge>
          <div
            className={`font-mono text-sm font-semibold text-center ${
              isDark ? "text-zinc-100" : "text-neutral-900"
            }`}
          >
            {trade.lotSize || "—"}
          </div>
          <div
            className={`text-sm font-medium ${isDark ? "text-zinc-100" : "text-neutral-900"}`}
          >
            ₹{trade.entryPremium.toFixed(2)}
          </div>
          <div
            className={`text-sm font-medium ${isDark ? "text-zinc-100" : "text-neutral-900"}`}
          >
            {trade.exitPremium
              ? `₹${trade.exitPremium.toFixed(2)}`
              : "—"}
          </div>
          <div
            className={`text-xs ${
              isDark ? "text-zinc-300" : "text-neutral-600"
            }`}
          >
            {formatDuration(duration)}
          </div>
          <div
            className={`text-sm font-medium whitespace-nowrap ${isDark ? "text-zinc-100" : "text-neutral-900"}`}
          >
            {premiumCaptured !== null
              ? `${premiumCaptured >= 0 ? "+" : ""}${premiumCaptured.toFixed(2)} pts`
              : "—"}
          </div>
          <div
            className={`text-sm font-semibold whitespace-nowrap ${pnl === undefined ? "text-neutral-400" : pnl >= 0 ? "text-green-600" : "text-red-600"}`}
          >
            {pnl !== undefined
              ? `${pnl >= 0 ? "+" : ""}${formatCurrency(pnl)}`
              : "Open"}
          </div>
          <Badge
            variant="outline"
            className={`text-xs ${
              pnl === undefined
                ? "bg-neutral-50 border-neutral-200 text-neutral-600"
                : pnl >= 0
                  ? "bg-green-50 border-green-200 text-green-700"
                  : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            {pnl === undefined
              ? "Open"
              : pnl >= 0
                ? "Win"
                : "Loss"}
          </Badge>

          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedTradeId(trade.id)}
              title="Open Trade Review & Psychology Sheet"
              className="h-7 px-2"
            >
              <Eye className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleEdit}
              title="Full Trade Entry Edit"
              className="h-7 px-2"
            >
              <Edit2 className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDelete}
              title="Delete Trade"
              className="h-7 px-2 text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        </div>
      </div>
    );
  };

  const NUMERIC_COLS: ColKey[] = ["no", "lots", "entry", "exit", "duration", "premium", "pnl"];

  const ExcelHeaderCell = ({
    colKey,
    label,
    align = "left",
  }: {
    colKey: ColKey;
    label: string;
    align?: "left" | "center";
  }) => {
    const isNumeric = NUMERIC_COLS.includes(colKey);
    const isDateCol = colKey === "date";
    const sortIndex = sortRules.findIndex((r) => r.key === colKey);
    const activeSort = sortIndex >= 0 ? sortRules[sortIndex] : null;
    const activeVals = colValueFilters[colKey] || [];
    const activeNum = colNumFilters[colKey];
    const isFiltered = isDateCol
      ? Boolean(colDateRange.start)
      : activeVals.length > 0 || Boolean(activeNum && (activeNum.min !== "" || activeNum.max !== ""));
    const isOpen = openMenuCol === colKey;

    const options = (columnUniqueValues[colKey] || []).filter((v) =>
      v.toLowerCase().includes(colMenuSearch.toLowerCase()),
    );

    const toggleCheckboxVal = (val: string) => {
      setColValueFilters((prev) => {
        const cur = prev[colKey] || [];
        const next = cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val];
        return { ...prev, [colKey]: next };
      });
      setCurrentPage(1);
    };

    return (
      <div className={`relative flex items-center gap-1 ${align === "center" ? "justify-center" : ""}`}>
        <button
          type="button"
          onClick={(e) => {
            const nextDir = activeSort?.dir === "desc" ? "asc" : "desc";
            if (activeSort?.dir === "asc" && !e.shiftKey) {
              removeColumnSort(colKey);
            } else {
              setColumnSort(colKey, nextDir, e.shiftKey || sortRules.length > 0);
            }
          }}
          title="Click to sort · Shift+Click for multi-level sort"
          className={`text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer truncate ${
            activeSort
              ? "text-blue-500 font-semibold"
              : isDark
                ? "text-zinc-400 hover:text-zinc-100"
                : "text-neutral-600 hover:text-neutral-900"
          }`}
        >
          <span>{label}</span>
          {activeSort && (
            <span className="inline-flex items-center text-[10px] px-1 rounded bg-blue-500/15 text-blue-500">
              {sortIndex + 1}
              {activeSort.dir === "asc" ? "↑" : "↓"}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setColMenuSearch("");
            if (isOpen) {
              setOpenMenuCol(null);
              return;
            }
            const rect = e.currentTarget.getBoundingClientRect();
            const popoverWidth = isDateCol ? 288 : 240;
            const left = Math.min(rect.left, window.innerWidth - popoverWidth - 12);
            setMenuCoords({ top: rect.bottom + 6, left: Math.max(8, left) });
            if (isDateCol) {
              const anchor = colDateRange.start || Array.from(tradeDatesSet).sort().pop();
              if (anchor) {
                const [ay, am] = anchor.split("-").map(Number);
                setCalViewMonth({ year: ay, month: am - 1 });
              }
            }
            setOpenMenuCol(colKey);
          }}
          className={`p-0.5 rounded transition-colors cursor-pointer ${
            isFiltered
              ? "text-blue-500 bg-blue-500/15"
              : isDark
                ? "text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800"
                : "text-neutral-400 hover:text-neutral-700 hover:bg-neutral-200/70"
          }`}
          title={`Filter & sort ${label}`}
        >
          <Filter className="size-3" />
        </button>

        {isOpen &&
          menuCoords &&
          createPortal(
            <div
              ref={colMenuRef}
              onClick={(e) => e.stopPropagation()}
              style={{ top: menuCoords.top, left: menuCoords.left }}
              className={`fixed ${
                isDateCol ? "w-72" : "w-60"
              } rounded-xl border shadow-2xl z-50 p-2.5 text-xs space-y-2 ${
                isDark
                  ? "bg-zinc-900 border-zinc-700 text-zinc-100"
                  : "bg-white border-neutral-200 text-neutral-800"
              }`}
            >
            <div className={`pb-2 border-b space-y-1 ${isDark ? "border-zinc-800" : "border-neutral-100"}`}>
              <button
                type="button"
                onClick={() => {
                  setColumnSort(colKey, "asc", true);
                  setOpenMenuCol(null);
                }}
                className={`w-full text-left px-2 py-1.5 rounded-lg flex items-center justify-between cursor-pointer ${
                  isDark ? "hover:bg-zinc-800" : "hover:bg-neutral-100"
                }`}
              >
                <span>{isNumeric ? "Sort Smallest → Largest" : "Sort A → Z"}</span>
                {activeSort?.dir === "asc" && <Check className="size-3.5 text-blue-500" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setColumnSort(colKey, "desc", true);
                  setOpenMenuCol(null);
                }}
                className={`w-full text-left px-2 py-1.5 rounded-lg flex items-center justify-between cursor-pointer ${
                  isDark ? "hover:bg-zinc-800" : "hover:bg-neutral-100"
                }`}
              >
                <span>{isNumeric ? "Sort Largest → Smallest" : "Sort Z → A"}</span>
                {activeSort?.dir === "desc" && <Check className="size-3.5 text-blue-500" />}
              </button>
              {activeSort && (
                <button
                  type="button"
                  onClick={() => {
                    removeColumnSort(colKey);
                    setOpenMenuCol(null);
                  }}
                  className="w-full text-left px-2 py-1 text-red-500 hover:underline cursor-pointer"
                >
                  Remove Sort Level
                </button>
              )}
            </div>

            {isNumeric ? (
              <div className="space-y-2">
                <div className="font-medium opacity-75">Number Filter</div>
                <select
                  value={activeNum?.op || "between"}
                  onChange={(e) =>
                    setColNumFilters((prev) => ({
                      ...prev,
                      [colKey]: {
                        op: e.target.value as NumCondition["op"],
                        min: prev[colKey]?.min || "",
                        max: prev[colKey]?.max || "",
                      },
                    }))
                  }
                  className={`w-full px-2 py-1 rounded border outline-none ${
                    isDark ? "bg-zinc-950 border-zinc-700" : "bg-neutral-50 border-neutral-200"
                  }`}
                >
                  <option value="between">Between (Min – Max)</option>
                  <option value="gt">Greater than (&gt;)</option>
                  <option value="lt">Less than (&lt;)</option>
                </select>
                <div className="flex items-center gap-1.5">
                  {(activeNum?.op || "between") !== "lt" && (
                    <input
                      type="number"
                      placeholder={(activeNum?.op || "between") === "gt" ? "Value" : "Min"}
                      value={activeNum?.min || ""}
                      onChange={(e) => {
                        setColNumFilters((prev) => ({
                          ...prev,
                          [colKey]: {
                            op: prev[colKey]?.op || "between",
                            min: e.target.value,
                            max: prev[colKey]?.max || "",
                          },
                        }));
                        setCurrentPage(1);
                      }}
                      className={`w-full px-2 py-1 rounded border outline-none ${
                        isDark ? "bg-zinc-950 border-zinc-700" : "bg-neutral-50 border-neutral-200"
                      }`}
                    />
                  )}
                  {(activeNum?.op || "between") === "between" && <span>–</span>}
                  {(activeNum?.op || "between") !== "gt" && (
                    <input
                      type="number"
                      placeholder={(activeNum?.op || "between") === "lt" ? "Value" : "Max"}
                      value={activeNum?.max || ""}
                      onChange={(e) => {
                        setColNumFilters((prev) => ({
                          ...prev,
                          [colKey]: {
                            op: prev[colKey]?.op || "between",
                            min: prev[colKey]?.min || "",
                            max: e.target.value,
                          },
                        }));
                        setCurrentPage(1);
                      }}
                      className={`w-full px-2 py-1 rounded border outline-none ${
                        isDark ? "bg-zinc-950 border-zinc-700" : "bg-neutral-50 border-neutral-200"
                      }`}
                    />
                  )}
                </div>
                {isFiltered && (
                  <button
                    type="button"
                    onClick={() => {
                      setColNumFilters((prev) => {
                        const copy = { ...prev };
                        delete copy[colKey];
                        return copy;
                      });
                      setOpenMenuCol(null);
                    }}
                    className="text-red-500 hover:underline cursor-pointer"
                  >
                    Clear Range
                  </button>
                )}
              </div>
            ) : isDateCol ? (
              (() => {
                const { year, month } = calViewMonth;
                const firstWeekday = new Date(year, month, 1).getDay();
                const daysInMonth = new Date(year, month + 1, 0).getDate();
                const monthLabel = new Date(year, month, 1).toLocaleDateString("en-IN", {
                  month: "long",
                  year: "numeric",
                });

                const cells: (string | null)[] = Array(firstWeekday).fill(null);
                for (let d = 1; d <= daysInMonth; d++) {
                  cells.push(
                    `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
                  );
                }

                const handleDayClick = (ymd: string) => {
                  if (colDateRange.mode === "single") {
                    setColDateRange({ mode: "single", start: ymd, end: null });
                    setCurrentPage(1);
                    setOpenMenuCol(null);
                  } else {
                    if (!colDateRange.start || colDateRange.end) {
                      setColDateRange({ mode: "range", start: ymd, end: null });
                      setCalHoverDate(null);
                    } else {
                      const [lo, hi] =
                        colDateRange.start <= ymd
                          ? [colDateRange.start, ymd]
                          : [ymd, colDateRange.start];
                      setColDateRange({ mode: "range", start: lo, end: hi });
                      setCalHoverDate(null);
                      setCurrentPage(1);
                      setOpenMenuCol(null);
                    }
                  }
                };

                const effectiveEnd =
                  colDateRange.mode === "range"
                    ? colDateRange.end || calHoverDate || colDateRange.start
                    : colDateRange.start;
                const [rangeLo, rangeHi] =
                  colDateRange.start && effectiveEnd
                    ? colDateRange.start <= effectiveEnd
                      ? [colDateRange.start, effectiveEnd]
                      : [effectiveEnd, colDateRange.start]
                    : [null, null];

                return (
                  <div className="space-y-2">
                    <div
                      className={`grid grid-cols-2 p-0.5 rounded-lg border ${
                        isDark
                          ? "bg-zinc-950 border-zinc-800"
                          : "bg-neutral-100 border-neutral-200"
                      }`}
                    >
                      {(["single", "range"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setColDateRange((prev) => ({
                              mode: m,
                              start: prev.start,
                              end: m === "single" ? null : prev.end,
                            }));
                            setCalHoverDate(null);
                            setCurrentPage(1);
                          }}
                          className={`py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                            colDateRange.mode === m
                              ? isDark
                                ? "bg-zinc-800 text-white"
                                : "bg-white text-neutral-900 shadow-xs"
                              : isDark
                                ? "text-zinc-400 hover:text-zinc-200"
                                : "text-neutral-600 hover:text-neutral-900"
                          }`}
                        >
                          {m === "single" ? "Single Date" : "Date Range"}
                        </button>
                      ))}
                    </div>

                    <div
                      className={`px-2 py-1 rounded-md text-[11px] flex items-center justify-between ${
                        isDark ? "bg-zinc-950 text-zinc-300" : "bg-neutral-50 text-neutral-600"
                      }`}
                    >
                      {!colDateRange.start ? (
                        <span>
                          {colDateRange.mode === "single"
                            ? "Pick a date below"
                            : "Click start date"}
                        </span>
                      ) : colDateRange.mode === "single" ? (
                        <span className="font-medium text-blue-500">
                          {formatShortYMD(colDateRange.start)}
                        </span>
                      ) : colDateRange.end ? (
                        <span className="font-medium text-blue-500">
                          {formatShortYMD(colDateRange.start)} → {formatShortYMD(colDateRange.end)}
                        </span>
                      ) : (
                        <span className="text-amber-500">
                          From {formatShortYMD(colDateRange.start)} · pick end date
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between px-1">
                      <button
                        type="button"
                        onClick={() =>
                          setCalViewMonth(({ year: y, month: m }) =>
                            m === 0 ? { year: y - 1, month: 11 } : { year: y, month: m - 1 },
                          )
                        }
                        className={`p-1 rounded cursor-pointer ${
                          isDark ? "hover:bg-zinc-800" : "hover:bg-neutral-100"
                        }`}
                      >
                        <ChevronLeft className="size-3.5" />
                      </button>
                      <span className="font-semibold text-xs">{monthLabel}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCalViewMonth(({ year: y, month: m }) =>
                            m === 11 ? { year: y + 1, month: 0 } : { year: y, month: m + 1 },
                          )
                        }
                        className={`p-1 rounded cursor-pointer ${
                          isDark ? "hover:bg-zinc-800" : "hover:bg-neutral-100"
                        }`}
                      >
                        <ChevronRight className="size-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-7 text-center text-[10px] font-medium opacity-60">
                      {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((wd) => (
                        <div key={wd} className="py-0.5">
                          {wd}
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-y-0.5 text-center">
                      {cells.map((ymd, idx) => {
                        if (!ymd) return <div key={`empty-${idx}`} />;
                        const dayNum = Number(ymd.slice(8, 10));
                        const hasTrade = tradeDatesSet.has(ymd);
                        const isEdge = ymd === rangeLo || ymd === rangeHi;
                        const isInRange =
                          Boolean(rangeLo && rangeHi) && ymd >= rangeLo! && ymd <= rangeHi!;

                        return (
                          <button
                            key={ymd}
                            type="button"
                            onClick={() => handleDayClick(ymd)}
                            onMouseEnter={() => {
                              if (
                                colDateRange.mode === "range" &&
                                colDateRange.start &&
                                !colDateRange.end
                              ) {
                                setCalHoverDate(ymd);
                              }
                            }}
                            className={`relative h-7 w-full flex flex-col items-center justify-center text-[11px] transition-colors cursor-pointer ${
                              isEdge
                                ? "bg-blue-600 text-white font-bold rounded-md"
                                : isInRange
                                  ? isDark
                                    ? "bg-blue-500/25 text-blue-200"
                                    : "bg-blue-100 text-blue-900"
                                  : hasTrade
                                    ? isDark
                                      ? "font-semibold text-zinc-100 hover:bg-zinc-800 rounded-md"
                                      : "font-semibold text-neutral-900 hover:bg-neutral-100 rounded-md"
                                    : isDark
                                      ? "text-zinc-500 hover:bg-zinc-800/60 rounded-md"
                                      : "text-neutral-400 hover:bg-neutral-100 rounded-md"
                            }`}
                          >
                            <span>{dayNum}</span>
                            {hasTrade && (
                              <span
                                className={`w-1 h-1 rounded-full -mt-0.5 ${
                                  isEdge ? "bg-white" : "bg-blue-500"
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {isFiltered && (
                      <div
                        className={`pt-1.5 border-t flex justify-between items-center ${
                          isDark ? "border-zinc-800" : "border-neutral-100"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setColDateRange({ mode: "single", start: null, end: null });
                            setCalHoverDate(null);
                            setCurrentPage(1);
                            setOpenMenuCol(null);
                          }}
                          className="text-red-500 hover:underline cursor-pointer"
                        >
                          Clear Filter
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <div className="space-y-1.5">
                <input
                  type="text"
                  value={colMenuSearch}
                  onChange={(e) => setColMenuSearch(e.target.value)}
                  placeholder="Search values..."
                  className={`w-full px-2 py-1 rounded border outline-none ${
                    isDark ? "bg-zinc-950 border-zinc-700" : "bg-neutral-50 border-neutral-200"
                  }`}
                />
                <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                  {options.map((val) => {
                    const checked = activeVals.includes(val);
                    return (
                      <label
                        key={val}
                        className={`flex items-center gap-2 px-1.5 py-1 rounded cursor-pointer ${
                          isDark ? "hover:bg-zinc-800" : "hover:bg-neutral-100"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCheckboxVal(val)}
                          className="rounded accent-blue-500"
                        />
                        <span className="truncate">{val}</span>
                      </label>
                    );
                  })}
                </div>
                {isFiltered && (
                  <button
                    type="button"
                    onClick={() => {
                      setColValueFilters((prev) => {
                        const copy = { ...prev };
                        delete copy[colKey];
                        return copy;
                      });
                      setOpenMenuCol(null);
                    }}
                    className="text-red-500 hover:underline cursor-pointer pt-1"
                  >
                    Clear Filter
                  </button>
                )}
              </div>
            )}
            </div>,
            document.body,
          )}
      </div>
    );
  };
  const modalTradeIndex = selectedTradeId
    ? orderedFilteredTrades.findIndex((t) => t.id === selectedTradeId)
    : -1;
  const modalTrade = selectedTradeId
    ? modalTradeIndex >= 0
      ? orderedFilteredTrades[modalTradeIndex]
      : trades.find((t) => t.id === selectedTradeId) || null
    : null;
  const modalPrevTrade =
    modalTradeIndex > 0 ? orderedFilteredTrades[modalTradeIndex - 1] : null;
  const modalNextTrade =
    modalTradeIndex >= 0 && modalTradeIndex < orderedFilteredTrades.length - 1
      ? orderedFilteredTrades[modalTradeIndex + 1]
      : null;

  return (
    <div
      className={`min-h-screen ${
        isDark
          ? "bg-[#0A0A0A] text-zinc-100"
          : "bg-zinc-50 text-neutral-900"
      }`}
    >
      <div className={`max-w-[1500px] mx-auto px-4 pt-4 pb-3 ${isDark ? "bg-[#0A0A0A]" : "bg-neutral-50"}`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h1
              className={`text-xl font-bold tracking-tight ${
                isDark ? "text-zinc-100" : "text-neutral-900"
              }`}
            >
              Trade History
            </h1>
            <span
              className={`text-xs ${
                isDark ? "text-zinc-400" : "text-neutral-500"
              }`}
            >
              View and manage your trading journal
            </span>
          </div>

          <Link to="/journal">
            <Button
              size="sm"
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                isDark
                  ? "bg-zinc-100 text-black hover:bg-white"
                  : "bg-black text-white hover:bg-neutral-800"
              }`}
            >
              Add New Trade
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mb-3">
          <div
            className={`rounded-xl px-4 py-2.5 border flex items-center justify-between ${
              isDark
                ? "bg-zinc-900 border-zinc-800"
                : "bg-white border-neutral-200"
            }`}
          >
            <span className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
              Total Trades
            </span>
            <span className={`text-lg font-bold ${isDark ? "text-zinc-100" : "text-neutral-900"}`}>
              {excelFilteredTrades.length}
            </span>
          </div>

          <div
            className={`rounded-xl px-4 py-2.5 border flex items-center justify-between ${
              isDark
                ? "bg-zinc-900 border-zinc-800"
                : "bg-white border-neutral-200"
            }`}
          >
            <span className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
              Closed Trades
            </span>
            <span className={`text-lg font-bold ${isDark ? "text-zinc-100" : "text-neutral-900"}`}>
              {closedTrades}
            </span>
          </div>

          <div
            className={`rounded-xl px-4 py-2.5 border flex items-center justify-between ${
              isDark
                ? "bg-zinc-900 border-zinc-800"
                : "bg-white border-neutral-200"
            }`}
          >
            <span className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
              Open Trades
            </span>
            <span className={`text-lg font-bold ${isDark ? "text-zinc-100" : "text-neutral-900"}`}>
              {openTrades}
            </span>
          </div>

          <div
            className={`rounded-xl px-4 py-2.5 border flex items-center justify-between ${
              isDark
                ? "bg-zinc-900 border-zinc-800"
                : "bg-white border-neutral-200"
            }`}
          >
            <span className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
              Total P&L
            </span>
            <span className={`text-lg font-bold ${totalPnL >= 0 ? "text-green-600" : "text-red-600"}`}>
              {formatCurrency(totalPnL)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowExportModal(true)}
          >
            <Download className="size-4 mr-2" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleImportCSV}
          >
            <Upload className="size-4 mr-2" />
            Import CSV
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={expandAll}
          >
            <ChevronDown className="size-4 mr-2" />
            Expand All
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={collapseAll}
          >
            <ChevronUp className="size-4 mr-2" />
            Collapse All
          </Button>
        </div>

        <div
          className={`mt-2.5 p-2.5 rounded-xl border flex flex-wrap items-center gap-2.5 ${
            isDark
              ? "bg-zinc-900 border-zinc-800"
              : "bg-white border-neutral-200"
          }`}
        >
          <div className="relative flex-1 min-w-[200px]">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search strike, setup, notes..."
              className={`w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border outline-none transition-colors ${
                isDark
                  ? "bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-500 focus:border-zinc-600"
                  : "bg-neutral-50 border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400"
              }`}
            />
          </div>

          <div
            className={`flex items-center rounded-lg p-1 border ${
              isDark
                ? "bg-zinc-950 border-zinc-800"
                : "bg-neutral-100 border-neutral-200"
            }`}
          >
            {(["all", "today", "week", "month"] as const).map((preset) => (
              <button
                key={preset}
                onClick={() => {
                  setDateFilter(preset);
                  setCurrentPage(1);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                  dateFilter === preset
                    ? isDark
                      ? "bg-zinc-800 text-white"
                      : "bg-white text-neutral-900 shadow-xs"
                    : isDark
                      ? "text-zinc-400 hover:text-zinc-200"
                      : "text-neutral-600 hover:text-neutral-900"
                }`}
              >
                {preset === "all" ? "All Time" : preset}
              </button>
            ))}
          </div>

          <select
            value={setupFilter}
            onChange={(e) => {
              setSetupFilter(e.target.value);
              setCurrentPage(1);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border outline-none cursor-pointer ${
              isDark
                ? "bg-zinc-950 border-zinc-800 text-zinc-200"
                : "bg-neutral-50 border-neutral-200 text-neutral-700"
            }`}
          >
            <option value="all">All Setups</option>
            <option value="untagged">Untagged Setup</option>
            {uniqueSetups.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as any);
              setCurrentPage(1);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border outline-none cursor-pointer ${
              isDark
                ? "bg-zinc-950 border-zinc-800 text-zinc-200"
                : "bg-neutral-50 border-neutral-200 text-neutral-700"
            }`}
          >
            <option value="all">All Outcomes</option>
            <option value="win">Wins Only</option>
            <option value="loss">Losses Only</option>
            <option value="open">Open Trades</option>
          </select>

          <select
            value={optionTypeFilter}
            onChange={(e) => {
              setOptionTypeFilter(e.target.value as any);
              setCurrentPage(1);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border outline-none cursor-pointer ${
              isDark
                ? "bg-zinc-950 border-zinc-800 text-zinc-200"
                : "bg-neutral-50 border-neutral-200 text-neutral-700"
            }`}
          >
            <option value="all">CE & PE</option>
            <option value="call">CALL (CE)</option>
            <option value="put">PUT (PE)</option>
          </select>

          {phases && phases.length > 0 && (
            <select
              value={phaseFilter}
              onChange={(e) => {
                setPhaseFilter(e.target.value);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border outline-none cursor-pointer ${
                isDark
                  ? "bg-zinc-950 border-zinc-800 text-zinc-200"
                  : "bg-neutral-50 border-neutral-200 text-neutral-700"
              }`}
            >
              <option value="all">All Phases</option>
              {phases.map((p) => (
                <option key={p.id} value={p.id}>
                  Phase {p.phaseNumber} ({p.phaseType})
                </option>
              ))}
            </select>
          )}

          {(hasActiveFilters || hasExcelFilters) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="h-8 px-2.5 text-xs text-red-500 hover:text-red-600"
            >
              <RotateCcw className="size-3.5 mr-1" />
              Reset ({excelFilteredTrades.length}/{trades.length})
            </Button>
          )}
        </div>
      </div>

      {excelFilteredTrades.length === 0 ? (
        <div className={`text-center py-12 rounded-lg border ${isDark ? "bg-zinc-900 border-zinc-800" : "bg-neutral-50 border-neutral-200"}`}>
          <p className={`text-sm ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>
            No trades found. Start by adding your first trade!
          </p>
          <Link to="/journal">
            <Button className="mt-4">Add Trade</Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {symbols.map((symbol) => {
            const symbolTrades = groupedTrades[symbol];
            const symbolPnL = symbolTrades.reduce(
              (sum, trade) => sum + (calculatePnL(trade) || 0),
              0,
            );
            const sortedTrades = applyMultiSort(symbolTrades);

            return (
              <div
                key={symbol}
                className={`rounded-2xl overflow-hidden border shadow-sm ${
                  isDark
                    ? "bg-zinc-900 border-zinc-800"
                    : "bg-white border-neutral-200"
                }`}
              >
                <div
                  className={`border-b px-6 py-4 ${
                    isDark
                      ? "bg-zinc-950 border-zinc-800"
                      : "bg-neutral-50 border-neutral-200"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleSymbol(symbol)}
                        className="h-8 w-8 p-0"
                      >
                        {expandedSymbols[symbol] ? (
                          <ChevronUp className="size-4" />
                        ) : (
                          <ChevronDown className="size-4" />
                        )}
                      </Button>
                      <div>
                        <h3
                          className={`text-xl font-bold tracking-tight ${
                            isDark
                              ? "text-zinc-100"
                              : "text-neutral-900"
                          }`}
                        >
                          {symbol}
                        </h3>
                        <p
                          className={`text-xs ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          {symbolTrades.length} trades
                        </p>
                      </div>
                    </div>
                    <div
                      className={`text-2xl font-bold ${
                        symbolPnL >= 0
                          ? "text-green-500"
                          : "text-red-500"
                      }`}
                    >
                      {formatCurrency(symbolPnL)}
                    </div>
                  </div>
                </div>

                {expandedSymbols[symbol] && (
                  <div
                    className={`max-h-[600px] overflow-auto scrollbar-thin ${
                      isDark
                        ? "scrollbar-thumb-zinc-800 scrollbar-track-zinc-950"
                        : "scrollbar-thumb-neutral-400 scrollbar-track-neutral-100"
                    }`}
                    style={{ scrollbarWidth: "thin" }}
                  >
                    <div className="min-w-[1440px]">
                      <div
                        className={`sticky top-0 z-20 grid grid-cols-[50px_100px_80px_80px_140px_85px_105px_80px_70px_60px_80px_80px_65px_95px_115px_75px_100px] gap-2 py-3 px-4 border-b ${
                          isDark
                            ? "bg-zinc-950 border-zinc-800"
                            : "bg-neutral-50 border-neutral-200"
                        }`}
                      >
                        <ExcelHeaderCell colKey="no" label="No" />
                        <ExcelHeaderCell colKey="date" label="Date" />
                        <ExcelHeaderCell colKey="entryTime" label="Entry Time" />
                        <ExcelHeaderCell colKey="exitTime" label="Exit Time" />
                        <ExcelHeaderCell colKey="setup" label="Setup" />
                        <ExcelHeaderCell colKey="phaseType" label="Phase Type" />
                        <ExcelHeaderCell colKey="strike" label="Strike" />
                        <ExcelHeaderCell colKey="moneyness" label="Moneyness" />
                        <ExcelHeaderCell colKey="action" label="Action" />
                        <ExcelHeaderCell colKey="lots" label="# Lots" align="center" />
                        <ExcelHeaderCell colKey="entry" label="Entry ₹" />
                        <ExcelHeaderCell colKey="exit" label="Exit ₹" />
                        <ExcelHeaderCell colKey="duration" label="Duration" />
                        <ExcelHeaderCell colKey="premium" label="Premium" />
                        <ExcelHeaderCell colKey="pnl" label="P&L" />
                        <ExcelHeaderCell colKey="status" label="Status" />
                        <div
                          className={`text-xs font-medium ${
                            isDark ? "text-zinc-400" : "text-neutral-600"
                          }`}
                        >
                          Actions
                        </div>
                      </div>

                      {sortedTrades.map((trade) => (
                        <TradeRow
                          key={trade.id}
                          trade={trade}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {excelFilteredTrades.length > TRADES_PER_PAGE && (
        <div
          className={`mt-6 flex items-center justify-between rounded-2xl p-4 border ${
            isDark
              ? "bg-zinc-900 border-zinc-800"
              : "bg-white border-neutral-200"
          }`}
        >
          <div
            className={`text-sm ${
              isDark ? "text-zinc-400" : "text-neutral-600"
            }`}
          >
            Showing {startIndex + 1} -{" "}
            {Math.min(endIndex, excelFilteredTrades.length)} of{" "}
            {excelFilteredTrades.length} trades
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setCurrentPage((p) => Math.max(1, p - 1))
              }
              disabled={currentPage === 1}
              className="h-8"
            >
              <ChevronLeft className="size-4" />
              Previous
            </Button>

            <div className="flex items-center gap-1">
              {Array.from(
                { length: Math.min(5, totalPages) },
                (_, i) => {
                  let pageNum;
                  if (totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (currentPage >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  } else {
                    pageNum = currentPage - 2 + i;
                  }

                  return (
                    <Button
                      key={pageNum}
                      variant={
                        currentPage === pageNum
                          ? "default"
                          : "outline"
                      }
                      size="sm"
                      onClick={() => setCurrentPage(pageNum)}
                      className="h-8 w-8 p-0"
                    >
                      {pageNum}
                    </Button>
                  );
                },
              )}
              {totalPages > 5 &&
                currentPage < totalPages - 2 && (
                  <>
                    <span className={`px-1 ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>
                      ...
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(totalPages)}
                      className="h-8 w-8 p-0"
                    >
                      {totalPages}
                    </Button>
                  </>
                )}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setCurrentPage((p) =>
                  Math.min(totalPages, p + 1),
                )
              }
              disabled={currentPage === totalPages}
              className="h-8"
            >
              Next
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {modalTrade && (
        <TradeReviewModal
          trade={modalTrade}
          tradeNumber={tradeNumberMap.get(modalTrade.id)}
          prevTrade={modalPrevTrade}
          nextTrade={modalNextTrade}
          onSelectTrade={setSelectedTradeId}
          onUpdateTrade={updateTrade}
          isDark={isDark}
          isLightboxOpen={Boolean(lightbox)}
          onOpenLightbox={(images, index) => setLightbox({ images, index })}
          moneyness={calculateMoneyness(modalTrade)}
          durationFormatted={formatDuration(
            calculateDuration(modalTrade.entryTime, modalTrade.exitTime),
          )}
          premiumCaptured={calculatePremiumCaptured(modalTrade)}
          phaseType={getPhaseDetails(modalTrade.phase)?.phaseType}
          phaseLabel={(() => {
            const pd = getPhaseDetails(modalTrade.phase);
            return pd ? `Phase ${pd.phaseNumber} (${pd.phaseType})` : undefined;
          })()}
          setupOptions={setupOptions}
          entryEmotionOptions={entryEmotionOptions}
          inTradeEmotionOptions={inTradeEmotionOptions}
          exitEmotionOptions={exitEmotionOptions}
          postExitEmotionOptions={postExitEmotionOptions}
        />
      )}

      {lightbox && (
        <div className="fixed inset-0 bg-black/90 z-50 flex flex-col items-center justify-center" onClick={() => setLightbox(null)}>
          <div className="absolute top-4 left-0 right-0 flex items-center justify-between px-6 z-10" onClick={e => e.stopPropagation()}>
            <span className="text-white/70 text-sm">{lightbox.images[lightbox.index].label}</span>
            <div className="flex items-center gap-2">
              <button onClick={() => setLbZoom(z => Math.max(z - 0.5, 1))} className="bg-white/10 hover:bg-white/20 text-white rounded p-1.5 transition-colors"><ZoomOut className="size-4" /></button>
              <span className="text-white/70 text-xs w-12 text-center">{Math.round(lbZoom * 100)}%</span>
              <button onClick={() => setLbZoom(z => Math.min(z + 0.5, 5))} className="bg-white/10 hover:bg-white/20 text-white rounded p-1.5 transition-colors"><ZoomIn className="size-4" /></button>
              <button onClick={() => { setLbZoom(1); setLbPan({ x: 0, y: 0 }); }} className="bg-white/10 hover:bg-white/20 text-white rounded px-2 py-1.5 text-xs transition-colors">Reset</button>
              <button onClick={() => setLightbox(null)} className="bg-white/10 hover:bg-white/20 text-white rounded p-1.5 transition-colors ml-2"><XIcon className="size-4" /></button>
            </div>
          </div>

          <div
            className="overflow-hidden flex items-center justify-center"
            style={{ cursor: lbZoom > 1 ? "grab" : "zoom-in", width: "100vw", height: "100vh" }}
            onClick={e => { e.stopPropagation(); if (lbZoom === 1) setLbZoom(2); }}
            onWheel={e => { e.stopPropagation(); const delta = e.deltaY < 0 ? 0.25 : -0.25; setLbZoom(z => { const next = Math.min(Math.max(z + delta, 1), 5); if (next === 1) setLbPan({ x: 0, y: 0 }); return next; }); }}
            onMouseDown={e => { if (lbZoom <= 1) return; e.preventDefault(); lbDragRef.current = { startX: e.clientX, startY: e.clientY, panX: lbPan.x, panY: lbPan.y }; }}
            onMouseMove={e => { if (!lbDragRef.current) return; setLbPan({ x: lbDragRef.current.panX + (e.clientX - lbDragRef.current.startX), y: lbDragRef.current.panY + (e.clientY - lbDragRef.current.startY) }); }}
            onMouseUp={() => { lbDragRef.current = null; }}
            onMouseLeave={() => { lbDragRef.current = null; }}
          >
            <img
              src={lightbox.images[lightbox.index].url}
              alt={lightbox.images[lightbox.index].label}
              draggable={false}
              style={{ transform: `scale(${lbZoom}) translate(${lbPan.x / lbZoom}px, ${lbPan.y / lbZoom}px)`, transition: lbDragRef.current ? "none" : "transform 0.15s ease", maxHeight: "88vh", maxWidth: "90vw" }}
              className="object-contain rounded-lg shadow-2xl"
            />
          </div>

          {lightbox.images.length > 1 && (
            <>
              <button
                className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 text-white rounded-full p-2 transition-colors"
                onClick={e => { e.stopPropagation(); setLightbox(prev => prev ? { ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length } : null); }}
              >
                <ChevronLeft className="size-6" />
              </button>
              <button
                className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 text-white rounded-full p-2 transition-colors"
                onClick={e => { e.stopPropagation(); setLightbox(prev => prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null); }}
              >
                <ChevronRight className="size-6" />
              </button>
            </>
          )}

          <div className="absolute bottom-6 left-0 right-0 flex flex-col items-center gap-1 pointer-events-none">
            <span className="text-white font-medium text-sm tracking-wide uppercase">
              {lightbox.images[lightbox.index].label}
              {lightbox.images.length > 1 && (
                <span className="text-white/50 font-normal normal-case ml-2">{lightbox.index + 1}/{lightbox.images.length}</span>
              )}
            </span>
            <span className="text-white/40 text-xs">Scroll to zoom · Drag to pan · 0 to reset</span>
            {lightbox.images.length > 1 && (
              <div className="flex gap-2 mt-1 pointer-events-auto">
                {lightbox.images.map((_, i) => (
                  <button key={i} onClick={e => { e.stopPropagation(); setLightbox(prev => prev ? { ...prev, index: i } : null); }} className={`w-2 h-2 rounded-full transition-colors ${i === lightbox.index ? "bg-white" : "bg-white/30"}`} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {showExportModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowExportModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-2xl max-h-[88vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${
              isDark
                ? "bg-[#0F0F10] border-zinc-800 text-zinc-100"
                : "bg-white border-neutral-200 text-neutral-900"
            }`}
          >
            <div
              className={`px-5 py-3.5 border-b flex items-center justify-between ${
                isDark ? "bg-zinc-950 border-zinc-800" : "bg-neutral-50 border-neutral-200"
              }`}
            >
              <div>
                <h2 className="text-sm font-bold">Custom CSV Export</h2>
                <p className={`text-xs ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
                  Choose which dates/rows and columns to include in your export
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className={`p-1 rounded-lg ${
                  isDark ? "hover:bg-zinc-800 text-zinc-400" : "hover:bg-neutral-200 text-neutral-500"
                }`}
              >
                <XIcon className="size-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              <div
                className={`rounded-xl border p-3.5 space-y-3 ${
                  isDark ? "bg-zinc-900/80 border-zinc-800" : "bg-neutral-50 border-neutral-200"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider opacity-80">
                    1. Select Rows to Export
                  </span>
                  <span className="text-xs font-mono font-semibold text-indigo-500">
                    {rowsToExport.length} {rowsToExport.length === 1 ? "trade" : "trades"} matched
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {[
                    { id: "range", label: "Date Range" },
                    { id: "filtered", label: `Current Table View (${excelFilteredTrades.length})` },
                    { id: "all", label: `All Trades (${trades.length})` },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setExportRowMode(opt.id as "range" | "filtered" | "all")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        exportRowMode === opt.id
                          ? "bg-indigo-600 border-indigo-600 text-white"
                          : isDark
                            ? "bg-zinc-950 border-zinc-700 text-zinc-300 hover:bg-zinc-800"
                            : "bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-100"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {exportRowMode === "range" && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
                        From
                      </span>
                      <input
                        type="date"
                        value={exportDateFrom}
                        onChange={(e) => setExportDateFrom(e.target.value)}
                        className={`h-8 rounded-lg border px-2.5 text-xs ${
                          isDark
                            ? "bg-zinc-950 border-zinc-700 text-zinc-100 [color-scheme:dark]"
                            : "bg-white border-neutral-200 text-neutral-900"
                        }`}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
                        To
                      </span>
                      <input
                        type="date"
                        value={exportDateTo}
                        onChange={(e) => setExportDateTo(e.target.value)}
                        className={`h-8 rounded-lg border px-2.5 text-xs ${
                          isDark
                            ? "bg-zinc-950 border-zinc-700 text-zinc-100 [color-scheme:dark]"
                            : "bg-white border-neutral-200 text-neutral-900"
                        }`}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider opacity-80">
                    2. Select Columns ({selectedExportCols.length}/{ALL_CSV_KEYS.length})
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setSelectedExportCols(DEFAULT_CSV_KEYS)}
                      className="text-indigo-500 hover:underline font-medium"
                    >
                      No Charts (Recommended)
                    </button>
                    <span className="opacity-30">|</span>
                    <button
                      type="button"
                      onClick={() => setSelectedExportCols(ALL_CSV_KEYS)}
                      className="text-indigo-500 hover:underline font-medium"
                    >
                      Select All
                    </button>
                    <span className="opacity-30">|</span>
                    <button
                      type="button"
                      onClick={() => setSelectedExportCols([])}
                      className="text-red-500 hover:underline font-medium"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {CSV_EXPORT_GROUPS.map((grp) => {
                    const grpKeys = grp.cols.map((c) => c.key);
                    const allChecked = grpKeys.every((k) => selectedExportCols.includes(k));
                    return (
                      <div
                        key={grp.group}
                        className={`rounded-xl border p-3 ${
                          isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-neutral-50/70 border-neutral-200"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold">{grp.group}</span>
                          <button
                            type="button"
                            onClick={() => {
                              if (allChecked) {
                                setSelectedExportCols((prev) =>
                                  prev.filter((k) => !grpKeys.includes(k as any)),
                                );
                              } else {
                                setSelectedExportCols((prev) =>
                                  Array.from(new Set([...prev, ...grpKeys])),
                                );
                              }
                            }}
                            className="text-[11px] text-indigo-500 hover:underline"
                          >
                            {allChecked ? "Uncheck group" : "Check group"}
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                          {grp.cols.map((col) => {
                            const checked = selectedExportCols.includes(col.key);
                            return (
                              <label
                                key={col.key}
                                className={`flex items-center gap-2 text-xs px-2 py-1 rounded-md cursor-pointer ${
                                  isDark ? "hover:bg-zinc-800/70" : "hover:bg-neutral-100"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setSelectedExportCols((prev) =>
                                      checked
                                        ? prev.filter((k) => k !== col.key)
                                        : [...prev, col.key],
                                    )
                                  }
                                  className="rounded accent-indigo-600"
                                />
                                <span className="truncate">{col.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div
              className={`px-5 py-3 border-t flex items-center justify-between ${
                isDark ? "bg-zinc-950 border-zinc-800" : "bg-neutral-50 border-neutral-200"
              }`}
            >
              <span className={`text-xs ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
                Column selection is saved automatically
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowExportModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={exportToCSV}
                  disabled={rowsToExport.length === 0 || selectedExportCols.length === 0}
                  className="bg-indigo-600 text-white hover:bg-indigo-500"
                >
                  <Download className="size-3.5 mr-1.5" />
                  Export {rowsToExport.length} Trades
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {tradeValidationResult && (
        <CSVValidationDialog
          isOpen={showTradeValidation}
          onClose={() => setShowTradeValidation(false)}
          onConfirm={confirmTradeImport}
          result={tradeValidationResult}
          title="Trade History Import Validation"
          isDark={isDark}
          isLoading={isImporting}
        />
      )}
    </div>
  );
}
