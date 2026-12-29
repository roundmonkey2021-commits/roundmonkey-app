import { useState, useEffect, useRef } from "react";
import {
  Link,
  useSearchParams,
  useNavigate,
} from "react-router";
import { useForm } from "react-hook-form";
import {
  Plus,
  FileText,
  Settings as SettingsIcon,
  BarChart3,
  ArrowLeft,
  ChevronUp,
  ChevronDown,
  Moon,
  Sun,
  Eye,
  Edit2,
  Calendar,
  Info,
  RefreshCw,
  ZoomIn,
  ZoomOut,
  X as XIcon,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from "lucide-react";

import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Button } from "./ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { Textarea } from "./ui/textarea";
import { Checkbox } from "./ui/checkbox";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "./ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "./ui/popover";
import { Calendar as CalendarComponent } from "./ui/calendar";
import { cn } from "./ui/utils";
import { useTrades } from "../hooks/useTrades";
import { useSettings } from "../hooks/useSettings";
import { useTradingPhases } from "../hooks/useTradingPhases";
import { usePsychologySettings } from "../hooks/usePsychologySettings";
import { useTheme } from "../hooks/useTheme";
import { useAuth } from "../contexts/AuthContext";
import { getAllEmotions } from "../utils/emotionLookup";

// Format number in Indian numbering system
const formatIndianNumber = (num: number): string => {
  const numStr = Math.abs(num).toFixed(0);
  const lastThree = numStr.substring(numStr.length - 3);
  const otherNumbers = numStr.substring(0, numStr.length - 3);

  if (otherNumbers !== "") {
    return (
      otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ",") +
      "," +
      lastThree
    );
  }
  return lastThree;
};

// Format date without timezone issues (returns YYYY-MM-DD in local timezone)
const formatDateLocal = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

// Generate time options from 9:15 AM to 3:30 PM based on user's timeframe preference
const generateTimeOptions = (intervalMinutes: number) => {
  const times: string[] = [];
  const startHour = 9;
  const startMinute = 15;
  const endHour = 15;
  const endMinute = 30;

  for (let hour = startHour; hour <= endHour; hour++) {
    const startMin = hour === startHour ? startMinute : 0;
    const endMin = hour === endHour ? endMinute : 59;

    for (
      let minute = startMin;
      minute <= endMin;
      minute += intervalMinutes
    ) {
      const period = hour >= 12 ? "PM" : "AM";
      const displayHour =
        hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
      const timeStr = `${displayHour}:${minute.toString().padStart(2, "0")} ${period}`;
      times.push(timeStr);
    }
  }

  return times;
};

interface TradeFormData {
  date: string;
  entryTime: string;
  exitTime?: string;
  exitDate?: string;
  exitDay?: string; // NEW: Auto-calculated day from exit date
  day: string;
  assetClass: string;
  instrument: string;
  symbol: string;
  optionType: "call" | "put";
  strikePrice: string;
  expiryDate: string;
  tradeBasedOn?: string;
  action: "buy" | "sell";
  quantity: string;
  entryPremium: string;
  exitPremium?: string;
  entryPrice: string;
  exitPrice?: string;
  totalInvested: string;
  symbolPrice?: string;
  planEntryPrice?: string;
  planExitPrice?: string;
  planStopLoss?: string;
  planLotSize?: string;
  planQuantity?: string;
  planAction?: "buy" | "sell";
  planLotUnitSize?: string; // NEW: Units per lot (e.g., 65 for NIFTY)
  setup?: string;
  notes?: string;
  isPlanned?: boolean;
  exitReason?: string;
  earlyExit?: boolean;
  slModified?: boolean; // NEW: Was SL modified? (Yes/No)
  modifiedSL?: string; // NEW: New stop loss value
  slModificationReason?: string; // NEW: Reason for SL modification
  modifiedSLReason?: string; // LEGACY: Keep for backward compatibility
  isTrailingSL?: boolean; // NEW: Trailing SL (Yes/No)
  entryEmotions?: string;
  entryEmotionNotes?: string;
  inTradeEmotions?: string;
  inTradeEmotionNotes?: string;
  exitEmotions?: string;
  exitEmotionNotes?: string;
  postExitEmotions?: string;
  postExitEmotionNotes?: string;
  entryOrderType?: "limit" | "market";
  exitOrderType?: "limit" | "market";
  lotSize?: string;
  lotUnitSize?: string; // NEW: Units per lot for actual entry (e.g., 65 for NIFTY)
  allowedLotSize?: string;
  phase?: string;
}

export function TradeJournal() {
  const [searchParams] = useSearchParams();
  const editTradeId = searchParams.get("edit");
  const navigate = useNavigate();

  // Store the edit ID in a ref to preserve it even if URL changes
  const editTradeIdRef = useRef<string | null>(null);

  // Update ref when editTradeId changes
  useEffect(() => {
    if (editTradeId) {
      editTradeIdRef.current = editTradeId;
    }
  }, [editTradeId]);

  const { register, handleSubmit, reset, setValue, watch } =
    useForm<TradeFormData>({
      defaultValues: (() => {
        const today = new Date();
        return {
          date: formatDateLocal(today),
          day: today.toLocaleDateString("en-US", {
            weekday: "long",
          }),
          tradeBasedOn: "nifty",
          entryTime: "09:15",
          assetClass: "Index",
          instrument: "Options",
          symbol: "NIFTY",
          optionType: "call",
          phase: "", // Will be set from trading phases
          allowedLotSize: "1",
          action: "buy", // Default action
          planAction: "buy", // Default plan action
        };
      })(),
    });
  const { user, loading, isReady } = useAuth();
  const { addTrade, updateTrade, trades, loadTrades } =
    useTrades();
  const { settings } = useSettings();
  const { phases, loadPhases } = useTradingPhases();
  const {
    entries: psychologyEntries,
    loadEntries: loadPsychologyEntries,
  } = usePsychologySettings();
  const { isDark, toggleTheme } = useTheme();

  // Load trades when authenticated and session is ready (for edit mode)
  useEffect(() => {
    if (!loading && user && isReady) {
      loadTrades();
    }
  }, [user, loading, isReady]);

  // Load trading phases and psychology entries on mount
  useEffect(() => {
    loadPhases();
    loadPsychologyEntries();
  }, []);

  // Track if form has unsaved changes
  const [isFormDirty, setIsFormDirty] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Store trade display info for edit mode
  const [editTradeDisplayInfo, setEditTradeDisplayInfo] =
    useState<string>("");

  const [optionType, setOptionType] = useState<"call" | "put">(
    "call",
  );
  const [action, setAction] = useState<"buy" | "sell">("buy");
  const [assetClass, setAssetClass] = useState<string>("Index");
  const [instrument, setInstrument] =
    useState<string>("Options");
  const [symbol, setSymbol] = useState<string>("NIFTY");
  const [phase, setPhase] = useState<string>("");

  // Load emotions from Psychology Settings for dropdowns
  const [entryEmotions, setEntryEmotions] = useState<any[]>([]);
  const [inTradeEmotions, setInTradeEmotions] = useState<any[]>(
    [],
  );
  const [exitEmotions, setExitEmotions] = useState<any[]>([]);
  const [postExitEmotions, setPostExitEmotions] = useState<
    any[]
  >([]);

  // Load emotions reactively when psychology entries change
  useEffect(() => {
    const loadedEntryEmotions = getAllEmotions("entry");
    const loadedInTradeEmotions = getAllEmotions("inTrade");
    const loadedExitEmotions = getAllEmotions("exit");
    const loadedPostExitEmotions = getAllEmotions("postExit");

    console.log("=== EMOTIONS LOADED ===");
    console.log("Entry emotions:", loadedEntryEmotions.length, loadedEntryEmotions.map(e => e.type));
    console.log("In-Trade emotions:", loadedInTradeEmotions.length, loadedInTradeEmotions.map(e => e.type));
    console.log("Exit emotions:", loadedExitEmotions.length, loadedExitEmotions.map(e => e.type));
    console.log("Post-Exit emotions:", loadedPostExitEmotions.length, loadedPostExitEmotions.map(e => e.type));

    setEntryEmotions(loadedEntryEmotions);
    setInTradeEmotions(loadedInTradeEmotions);
    setExitEmotions(loadedExitEmotions);
    setPostExitEmotions(loadedPostExitEmotions);
  }, [psychologyEntries]); // Reactive: updates when psychology entries change

  // Current allowed lot size based on trading phase
  const currentAllowedLotSize =
    phase && phases
      ? phases.find((p) => p.id === phase)?.maxLotSize || 1
      : 1;

  // Update allowed lot size, asset class, symbol, and instrument based on selected phase
  useEffect(() => {
    if (phase && phases) {
      const selectedPhase = phases.find((p) => p.id === phase);
      if (selectedPhase) {
        setValue(
          "allowedLotSize",
          selectedPhase.maxLotSize.toString(),
        );
        setValue("assetClass", selectedPhase.assetClass);
        setValue("symbol", selectedPhase.symbol);
        setValue("instrument", selectedPhase.instrument);
        setAssetClass(selectedPhase.assetClass);
        setSymbol(selectedPhase.symbol);
        setInstrument(selectedPhase.instrument);
      }
    }
  }, [phase, setValue, phases]);

  // Chart attachments state
  const [symbolChart, setSymbolChart] = useState<string>("");
  const [giftNiftyChart, setGiftNiftyChart] = useState<string>("");
  const [callChart, setCallChart] = useState<string>("");
  const [putChart, setPutChart] = useState<string>("");

  // Paste target ref so the global paste handler knows which slot to fill
  const pasteChartTargetRef = useRef<"symbol" | "gift" | "call" | "put" | null>(null);

  // Global paste listener — reads pasteChartTargetRef to route clipboard image
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const target = pasteChartTargetRef.current;
      if (!target) return;
      const items = Array.from(e.clipboardData?.items ?? []);
      const imageItem = items.find(i => i.type.startsWith("image/"));
      if (!imageItem) return;
      const file = imageItem.getAsFile();
      if (file) handleChartUpload(file, target);
    };
    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, []);

  // Lightbox for chart preview
  const [tjLightbox, setTjLightbox] = useState<{ images: { url: string; label: string }[]; index: number } | null>(null);
  const [tjLbZoom, setTjLbZoom] = useState(1);
  const [tjLbPan, setTjLbPan] = useState({ x: 0, y: 0 });
  const tjLbDragRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);

  useEffect(() => { setTjLbZoom(1); setTjLbPan({ x: 0, y: 0 }); }, [tjLightbox?.index]);

  useEffect(() => {
    if (!tjLightbox) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTjLightbox(null);
      else if (e.key === "ArrowLeft") setTjLightbox(prev => prev ? { ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length } : null);
      else if (e.key === "ArrowRight") setTjLightbox(prev => prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null);
      else if (e.key === "+" || e.key === "=") setTjLbZoom(z => Math.min(z + 0.5, 5));
      else if (e.key === "-") setTjLbZoom(z => { const next = Math.max(z - 0.5, 1); if (next === 1) setTjLbPan({ x: 0, y: 0 }); return next; });
      else if (e.key === "0") { setTjLbZoom(1); setTjLbPan({ x: 0, y: 0 }); }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [tjLightbox]);

  // Helper to open lightbox for chart thumbnails
  const openTjLightbox = (clickedKey: "symbol" | "gift" | "call" | "put") => {
    const slots: { key: "symbol" | "gift" | "call" | "put"; label: string; url: string | null }[] = [
      { key: "symbol", label: "Symbol Chart",      url: symbolChart    || null },
      { key: "gift",   label: "Gift Nifty Chart",  url: giftNiftyChart || null },
      { key: "call",   label: "Call Option Chart",  url: callChart      || null },
      { key: "put",    label: "Put Option Chart",   url: putChart       || null },
    ];
    const imgs = slots.filter(s => s.url).map(s => ({ url: s.url!, label: s.label }));
    const idx = imgs.findIndex(img => img.label === slots.find(s => s.key === clickedKey)?.label);
    if (imgs.length > 0) setTjLightbox({ images: imgs, index: idx >= 0 ? idx : 0 });
  };

  // Warn user before closing/refreshing page with unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isFormDirty && !isSubmitting) {
        e.preventDefault();
        e.returnValue = ""; // Chrome requires returnValue to be set
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () =>
      window.removeEventListener(
        "beforeunload",
        handleBeforeUnload,
      );
  }, [isFormDirty, isSubmitting]);

  // Track form changes
  useEffect(() => {
    const subscription = watch(() => {
      // Only mark as dirty if not currently submitting or resetting
      if (!isFormDirty && !isSubmitting && !isResetting) {
        setIsFormDirty(true);
      }
    });
    return () => subscription.unsubscribe();
  }, [watch, isFormDirty, isSubmitting, isResetting]);

  // Load trade data when editing
  useEffect(() => {
    if (editTradeId) {
      setIsResetting(true);

      const tradeToEdit = trades.find(
        (t) => t.id === editTradeId,
      );
      if (tradeToEdit) {
        console.log("=== EDITING TRADE ===");
        console.log("Trade emotions:", {
          entry: tradeToEdit.entryEmotions,
          inTrade: tradeToEdit.inTradeEmotions,
          exit: tradeToEdit.exitEmotions,
          postExit: tradeToEdit.postExitEmotions,
        });
        console.log("Available emotion arrays:", {
          entryCount: entryEmotions.length,
          inTradeCount: inTradeEmotions.length,
          exitCount: exitEmotions.length,
          postExitCount: postExitEmotions.length,
        });
        if (exitEmotions.length > 0) {
          console.log(
            "Exit emotions available:",
            exitEmotions.map((e) => e.type),
          );
        }

        const tradeDate = new Date(tradeToEdit.timestamp);
        const formattedDate = formatDateLocal(tradeDate);

        const displayParts = [];
        if (tradeToEdit.date)
          displayParts.push(tradeToEdit.date);
        if (tradeToEdit.symbol)
          displayParts.push(tradeToEdit.symbol);
        if (tradeToEdit.strikePrice)
          displayParts.push(
            `${tradeToEdit.strikePrice} ${tradeToEdit.optionType.toUpperCase()}`,
          );
        setEditTradeDisplayInfo(displayParts.join(" • "));

        // Set state variables first
        setAssetClass(tradeToEdit.assetClass || "Index");
        setInstrument(tradeToEdit.instrument || "Options");
        setSymbol(tradeToEdit.symbol);
        setOptionType(tradeToEdit.optionType);
        setAction(tradeToEdit.action);
        setPhase(tradeToEdit.phase || "Phase 3");

        // Set all form values
        setTimeout(() => {
          setValue("date", formattedDate);
          setValue(
            "entryTime",
            tradeToEdit.entryTime || "09:15",
          );
          setValue("exitTime", tradeToEdit.exitTime || "");
          setValue("exitDate", tradeToEdit.exitDate || "");
          setValue("day", tradeToEdit.day || "Monday");
          setValue(
            "assetClass",
            tradeToEdit.assetClass || "Index",
          );
          setValue(
            "instrument",
            tradeToEdit.instrument || "Options",
          );
          setValue("symbol", tradeToEdit.symbol);
          setValue(
            "symbolPrice",
            tradeToEdit.symbolPrice?.toString() || "",
          );
          setValue("optionType", tradeToEdit.optionType);
          setValue(
            "strikePrice",
            tradeToEdit.strikePrice.toString(),
          );
          setValue("expiryDate", tradeToEdit.expiryDate);
          setValue("tradeBasedOn", tradeToEdit.tradeBasedOn || "nifty",
);
          setValue("action", tradeToEdit.action);
          setValue("quantity", tradeToEdit.quantity.toString());
          setValue(
            "entryPremium",
            tradeToEdit.entryPremium.toString(),
          );
          setValue(
            "exitPremium",
            tradeToEdit.exitPremium?.toString() || "",
          );
          setValue(
            "entryPrice",
            tradeToEdit.entryPremium.toString(),
          );
          setValue(
            "exitPrice",
            tradeToEdit.exitPremium?.toString() || "",
          );
          setValue(
            "totalInvested",
            tradeToEdit.totalInvested?.toString() || "",
          );
          setValue(
            "planEntryPrice",
            tradeToEdit.planEntryPrice?.toString() || "",
          );
          setValue(
            "planExitPrice",
            tradeToEdit.planExitPrice?.toString() || "",
          );
          setValue(
            "planStopLoss",
            tradeToEdit.planStopLoss?.toString() || "",
          );
          setValue(
            "planLotSize",
            tradeToEdit.planLotSize?.toString() || "",
          );
          setValue(
            "planLotUnitSize",
            tradeToEdit.planLotUnitSize?.toString() || "",
          );
          setValue(
            "planQuantity",
            tradeToEdit.planQuantity?.toString() || "",
          );
          setValue("planAction", tradeToEdit.planAction);
          setValue("setup", tradeToEdit.setup || "");
          setValue("notes", tradeToEdit.notes || "");
          setValue("isPlanned", tradeToEdit.isPlanned || false);
          setValue("exitReason", tradeToEdit.exitReason || "");
          setValue("earlyExit", tradeToEdit.earlyExit || false);
          setValue(
            "slModified",
            tradeToEdit.slModified || false,
          );
          setValue("modifiedSL", tradeToEdit.modifiedSL || "");
          setValue(
            "slModificationReason",
            tradeToEdit.slModificationReason || "",
          );
          setValue(
            "modifiedSLReason",
            tradeToEdit.modifiedSLReason || "",
          );
          setValue(
            "isTrailingSL",
            tradeToEdit.isTrailingSL || false,
          );
          setValue(
            "entryEmotions",
            tradeToEdit.entryEmotions || "",
          );
          setValue(
            "entryEmotionNotes",
            tradeToEdit.entryEmotionNotes || "",
          );
          setValue(
            "inTradeEmotions",
            tradeToEdit.inTradeEmotions || "",
          );
          setValue(
            "inTradeEmotionNotes",
            tradeToEdit.inTradeEmotionNotes || "",
          );
          setValue(
            "exitEmotions",
            tradeToEdit.exitEmotions || "",
          );
          setValue(
            "exitEmotionNotes",
            tradeToEdit.exitEmotionNotes || "",
          );
          setValue(
            "postExitEmotions",
            tradeToEdit.postExitEmotions || "",
          );
          setValue(
            "postExitEmotionNotes",
            tradeToEdit.postExitEmotionNotes || "",
          );
          setValue(
            "entryOrderType",
            tradeToEdit.entryOrderType || undefined,
          );
          setValue(
            "exitOrderType",
            tradeToEdit.exitOrderType || undefined,
          );
          setValue(
            "lotSize",
            tradeToEdit.lotSize?.toString() || "",
          );
          setValue(
            "lotUnitSize",
            tradeToEdit.lotUnitSize?.toString() || "",
          );
          setValue("phase", tradeToEdit.phase || "Phase 3");
          setValue(
            "allowedLotSize",
            tradeToEdit.allowedLotSize?.toString() ||
              currentAllowedLotSize.toString(),
          );

          console.log(
            "After setting values, exitEmotions value is:",
            watch("exitEmotions"),
          );

          // Load chart attachments
          if (tradeToEdit.symbolChart)
            setSymbolChart(tradeToEdit.symbolChart);
          if (tradeToEdit.giftNiftyChart)
  setGiftNiftyChart(
    tradeToEdit.giftNiftyChart,
  );
          if (tradeToEdit.callChart)
            setCallChart(tradeToEdit.callChart);
          if (tradeToEdit.putChart)
            setPutChart(tradeToEdit.putChart);

          setIsFormDirty(false);
          setIsResetting(false);
        }, 100);
      }
    }
  }, [editTradeId, trades, setValue, currentAllowedLotSize]);

  // Handle file upload for charts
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

  // Remove chart
  const removeChart = (
        chartType: "symbol" | "gift" | "call" | "put",
  ) => {
    if (chartType === "symbol") setSymbolChart("");
      else if (chartType === "gift")  setGiftNiftyChart("");
    else if (chartType === "call") setCallChart("");
    else if (chartType === "put") setPutChart("");
  };

  // Generate time options based on user's timeframe preference
  const timeOptions = generateTimeOptions(
    settings.timeframeMinutes,
  );

  // Generate expiry dates based on symbol (weekly and monthly expiries)
  const generateExpiryDates = (symbol: string) => {
    const expiryConfig: {
      [key: string]: {
        weekly: number | null;
        monthlyDay: number;
        hasQuarterly?: boolean;
      };
    } = {
      NIFTY: { weekly: 2, monthlyDay: 2, hasQuarterly: true }, // Tuesday weekly, Last Tuesday monthly
    };

    const config = expiryConfig[symbol] || {
      weekly: 2,
      monthlyDay: 2,
    };
    const dates: string[] = [];
    const today = new Date();

    // Helper function to check if a date is the last occurrence of that day in the month
    const isLastDayOfMonth = (
      date: Date,
      targetDay: number,
    ) => {
      const year = date.getFullYear();
      const month = date.getMonth();
      const lastDay = new Date(year, month + 1, 0);
      const lastDayOfWeek = lastDay.getDay();
      const diff = (lastDayOfWeek - targetDay + 7) % 7;
      const lastOccurrence = new Date(
        year,
        month,
        lastDay.getDate() - diff,
      );
      return date.getDate() === lastOccurrence.getDate();
    };

    // Helper function to check if a month is a quarterly month (March, June, Sep, Dec)
    const isQuarterlyMonth = (month: number) => {
      return [2, 5, 8, 11].includes(month); // 0-indexed
    };

    // Generate weekly expiries if available
    if (config.weekly !== null) {
      for (let week = 0; week < 12; week++) {
        const date = new Date(today);
        const currentDay = date.getDay();
        const daysUntilExpiry =
          (config.weekly - currentDay + 7) % 7 || 7;

        date.setDate(
          date.getDate() + daysUntilExpiry + week * 7,
        );

        const dateStr = date.toISOString().split("T")[0];
        let displayStr = `${dateStr} (${date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })})`;

        // Check if this is the last occurrence of this day in the month
        if (isLastDayOfMonth(date, config.weekly)) {
          // Check if it's also a quarterly month
          if (
            config.hasQuarterly &&
            isQuarterlyMonth(date.getMonth())
          ) {
            displayStr += " - Quarterly";
          } else {
            displayStr += " - Monthly";
          }
        }

        dates.push(dateStr + "|" + displayStr);
      }
    } else {
      // For symbols without weekly expiries, generate monthly expiries only
      for (
        let monthOffset = 0;
        monthOffset < 6;
        monthOffset++
      ) {
        const date = new Date(
          today.getFullYear(),
          today.getMonth() + monthOffset,
          1,
        );
        const lastDay = new Date(
          date.getFullYear(),
          date.getMonth() + 1,
          0,
        );
        const lastDayOfWeek = lastDay.getDay();
        const diff =
          (lastDayOfWeek - config.monthlyDay + 7) % 7;
        const lastDayExpiry = new Date(
          date.getFullYear(),
          date.getMonth(),
          lastDay.getDate() - diff,
        );

        // Only add if it's in the future
        if (lastDayExpiry >= today) {
          const dateStr = lastDayExpiry
            .toISOString()
            .split("T")[0];
          const displayStr = `${dateStr} (${lastDayExpiry.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}) - Monthly`;
          dates.push(dateStr + "|" + displayStr);
        }
      }
    }

    // Sort dates chronologically
    dates.sort((a, b) => {
      const dateA = a.split("|")[0];
      const dateB = b.split("|")[0];
      return dateA.localeCompare(dateB);
    });

    return dates;
  };

  const expiryOptions = generateExpiryDates(symbol);

  // Helper function to convert time to 24-hour format (handles both 12-hour and 24-hour inputs)
  const convertTo24Hour = (timeStr: string): string => {
    // If already in 24-hour format (HH:MM), just add seconds
    if (!timeStr.includes(" ")) {
      const [hours, minutes] = timeStr.split(":");
      return `${hours.padStart(2, "0")}:${minutes.padStart(2, "0")}:00`;
    }

    // Convert from 12-hour format (HH:MM AM/PM)
    const [time, period] = timeStr.split(" ");
    let [hours, minutes] = time.split(":");

    if (period === "PM" && hours !== "12") {
      hours = String(parseInt(hours) + 12);
    } else if (period === "AM" && hours === "12") {
      hours = "00";
    }

    return `${hours.padStart(2, "0")}:${minutes}:00`;
  };

  const onSubmit = async (data: TradeFormData) => {
    // Validate required fields
    if (!data.expiryDate || data.expiryDate.trim() === '') {
      alert('Expiry Date is required. Please select an expiry date.');
      return;
    }

    setIsSubmitting(true); // Mark as submitting to prevent navigation warnings

    const entryTime24 = convertTo24Hour(data.entryTime);
    const exitTime24 = data.exitTime
      ? convertTo24Hour(data.exitTime)
      : null;

    // Auto-populate exitDate if exitPremium is provided but exitDate is not
    let exitDate = data.exitDate;
    if (data.exitPremium && !exitDate) {
      exitDate = data.date; // Default to entry date if not specified
    }

    const tradeData = {
      timestamp: new Date(
        `${data.date}T${entryTime24}`,
      ).toISOString(),
      symbol: data.symbol,
      optionType: data.optionType,
      strikePrice: parseFloat(data.strikePrice),
      expiryDate: data.expiryDate,
      tradeBasedOn: data.tradeBasedOn,
      action: data.action,
      quantity: parseInt(data.quantity),
      entryPremium: parseFloat(data.entryPremium),
      exitPremium: data.exitPremium
        ? parseFloat(data.exitPremium)
        : undefined,
      entryPrice: parseFloat(data.entryPrice),
      exitPrice: data.exitPrice
        ? parseFloat(data.exitPrice)
        : undefined,
      entryTime: data.entryTime,
      exitTime: data.exitTime,
      exitDate: exitDate,
      exitReason: data.exitReason,
      earlyExit: data.earlyExit,
      slModified: data.slModified, // FIXED: Add "Was SL Modified?" radio value
      modifiedSL: data.modifiedSL, // New SL value (text input)
      slModificationReason: data.slModificationReason, // Reason for SL modification
      modifiedSLReason: data.modifiedSLReason, // LEGACY compatibility
      isTrailingSL: data.isTrailingSL, // FIXED: Add "Trailing SL" radio value
      entryEmotions: data.entryEmotions,
      entryEmotionNotes: data.entryEmotionNotes,
      inTradeEmotions: data.inTradeEmotions,
      inTradeEmotionNotes: data.inTradeEmotionNotes,
      exitEmotions: data.exitEmotions,
      exitEmotionNotes: data.exitEmotionNotes,
      postExitEmotions: data.postExitEmotions,
      postExitEmotionNotes: data.postExitEmotionNotes,
      totalInvested: parseFloat(data.totalInvested),
      symbolPrice: data.symbolPrice
        ? parseFloat(data.symbolPrice)
        : undefined,
      planEntryPrice: data.planEntryPrice
        ? parseFloat(data.planEntryPrice)
        : undefined,
      planExitPrice: data.planExitPrice
        ? parseFloat(data.planExitPrice)
        : undefined,
      planStopLoss: data.planStopLoss
        ? parseFloat(data.planStopLoss)
        : undefined,
      planLotSize: data.planLotSize
        ? parseFloat(data.planLotSize)
        : undefined,
      planQuantity: data.planQuantity
        ? parseInt(data.planQuantity)
        : undefined,
      planAction: data.planAction,
      planLotUnitSize: data.planLotUnitSize
        ? parseInt(data.planLotUnitSize)
        : undefined,
      setup: data.setup,
      notes: data.notes,
      isPlanned: data.isPlanned,
      assetClass: data.assetClass,
      instrument: data.instrument,
      day: data.day,
      symbolChart: symbolChart || undefined,
      giftNiftyChart: giftNiftyChart || undefined,
      callChart: callChart || undefined,
      putChart: putChart || undefined,
      entryOrderType: data.entryOrderType,
      exitOrderType: data.exitOrderType,
      lotSize: data.lotSize
        ? parseInt(data.lotSize)
        : undefined,
      lotUnitSize: data.lotUnitSize
        ? parseInt(data.lotUnitSize)
        : undefined,
      allowedLotSize: data.allowedLotSize
        ? parseInt(data.allowedLotSize)
        : currentAllowedLotSize,
      phase: data.phase,
    };

    // Use the ref value which is preserved even if URL changes
    const currentEditId = editTradeIdRef.current;

    try {
      if (currentEditId) {
        // Update existing trade
        await updateTrade(currentEditId, tradeData);
        alert("Trade updated successfully!");
      } else {
        // Create new trade
        const trade = {
          id: Date.now().toString(),
          ...tradeData,
        };
        await addTrade(trade);
        alert("Trade added successfully!");
      }
    } catch (error) {
      console.error("Error saving trade:", error);
      alert("Failed to save trade. Please try again.");
      setIsSubmitting(false);
      return;
    }

    // Reset form and navigate back to history
    setIsResetting(true); // Prevent dirty flag during reset
    reset({
      date: formatDateLocal(new Date()),
      entryTime: "9:15 AM",
      assetClass: "Index",
      instrument: "Options",
      symbol: "NIFTY",
      optionType: "call",
      day: "Monday",
      phase: "",
      allowedLotSize: "1",
      action: "buy",
      planAction: "buy",
    });
    setOptionType("call");
    setAction("buy");
    setAssetClass("Index");
    setInstrument("Options");
    setSymbol("NIFTY");
    setPhase("");
    setSymbolChart("");
    setGiftNiftyChart("");
    setCallChart("");
    setPutChart("");

    // Mark form as clean after successful submission
    setIsFormDirty(false);
    setIsSubmitting(false);
    setTimeout(() => setIsResetting(false), 100); // Reset flag after React processes updates

    // Navigate back to history if editing (use saved value)
    if (currentEditId) {
      editTradeIdRef.current = null; // Clear the ref
      window.location.href = "/history";
    }
  };

  // Function to reset form to initial state
  const handleNewTrade = () => {
    if (isFormDirty) {
      const confirmReset = window.confirm(
        "You have unsaved changes. Are you sure you want to start a new trade? All current data will be lost.",
      );
      if (!confirmReset) return;
    }

    setIsResetting(true); // Prevent dirty flag during reset
    const today = new Date();
    reset({
      date: formatDateLocal(today),
      day: today.toLocaleDateString("en-US", {
        weekday: "long",
      }),
      entryTime: "09:15",
      assetClass: "Index",
      instrument: "Options",
      symbol: "NIFTY",
      optionType: "call",
      phase: "",
      allowedLotSize: "1",
      action: "buy",
      planAction: "buy",
    });
    setOptionType("call");
    setAction("buy");
    setAssetClass("Index");
    setInstrument("Options");
    setSymbol("NIFTY");
    setPhase("");
    setSymbolChart("");
    setCallChart("");
    setPutChart("");
    setIsFormDirty(false);
    setIsSubmitting(false);
    setTimeout(() => setIsResetting(false), 100); // Reset flag after React processes updates
  };

  // Handle Cancel Edit - discard changes and go back to history
  const handleCancelEdit = () => {
    setIsResetting(true); // Prevent dirty flag during cancel
    setIsFormDirty(false); // Clear dirty flag BEFORE navigation to prevent blocker
    setTimeout(() => {
      navigate("/history");
      setIsResetting(false);
    }, 0);
  };

  return (
    <div
      className={`min-h-full ${
        isDark
          ? "bg-zinc-950 text-zinc-100"
          : "bg-neutral-50 text-neutral-900"
      }`}
    >
      {/* ===== PAGE HEADER ===== */}
      <div className={`border-b ${isDark ? "bg-zinc-950 border-zinc-800/60" : "bg-white border-neutral-200"}`}>
        <div className="max-w-[1500px] mx-auto px-6 py-6">
          <div className="flex flex-wrap items-start gap-4">
            <div className="flex-1 min-w-0">
              {editTradeId && (
                <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium mb-3 ${isDark ? "bg-blue-500/10 text-blue-400 border border-blue-500/20" : "bg-blue-50 text-blue-700 border border-blue-200"}`}>
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-blue-500" />
                  </span>
                  Editing: {editTradeDisplayInfo || "Trade"}
                </div>
              )}
              <h1 className={`text-3xl font-bold tracking-tight ${isDark ? "text-zinc-100" : "text-neutral-900"}`}>
                {editTradeId ? "Edit Trade" : "New Trade Entry"}
              </h1>
              <p className={`text-sm mt-1 ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
                {editTradeId ? "Update your trade details below." : "Capture the trade while the details are fresh."}
              </p>
            </div>

            {/* Live trade snapshot ribbon */}
            {phase && (
              <div className={`flex items-center gap-3 px-4 py-2.5 rounded-xl border text-sm flex-wrap ${isDark ? "bg-zinc-900 border-zinc-800" : "bg-neutral-50 border-neutral-200"}`}>
                <span className={`font-mono font-bold ${isDark ? "text-zinc-100" : "text-neutral-900"}`}>{symbol}</span>
                {instrument === "Options" && (
                  <span className={`font-mono font-semibold px-2 py-0.5 rounded text-xs ${optionType === "call" ? isDark ? "bg-emerald-950/40 text-emerald-300" : "bg-emerald-50 text-emerald-700" : isDark ? "bg-red-950/40 text-red-300" : "bg-red-50 text-red-700"}`}>
                    {watch("strikePrice") || "—"} {optionType?.toUpperCase()}
                  </span>
                )}
                <span className={`font-semibold px-2 py-0.5 rounded text-xs ${watch("action") === "buy" ? isDark ? "bg-emerald-950/40 text-emerald-300" : "bg-emerald-50 text-emerald-700" : isDark ? "bg-red-950/40 text-red-300" : "bg-red-50 text-red-700"}`}>
                  {(watch("action") || "—").toUpperCase()}
                </span>
                {watch("entryPremium") && (
                  <span className={`font-mono text-xs ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>@ {watch("entryPremium")}</span>
                )}
                {watch("exitPremium") && watch("entryPremium") && watch("lotSize") && watch("lotUnitSize") && (() => {
                  const a = watch("action"); const e = parseFloat(watch("entryPremium") || "0"); const x = parseFloat(watch("exitPremium") || "0");
                  const ls = parseFloat(watch("lotSize") || "0"); const lu = parseFloat(watch("lotUnitSize") || "0");
                  const pnl = (a === "buy" ? x - e : e - x) * ls * lu;
                  return (
                    <span className={`font-mono font-bold text-xs px-2 py-0.5 rounded ${pnl >= 0 ? isDark ? "bg-emerald-950/40 text-emerald-300" : "bg-emerald-50 text-emerald-700" : isDark ? "bg-red-950/40 text-red-300" : "bg-red-50 text-red-700"}`}>
                      {pnl >= 0 ? "+" : ""}₹{formatIndianNumber(pnl)}
                    </span>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ===== STICKY SECTION NAV ===== */}
      <div className={`sticky top-0 z-30 border-b ${isDark ? "bg-zinc-950/95 border-zinc-800/60 backdrop-blur" : "bg-white/95 border-neutral-200 backdrop-blur"}`}>
        <div className="max-w-[1500px] mx-auto px-6">
          <div className="flex items-center overflow-x-auto scrollbar-thin">
            {([
              { num: "01", label: "Overview",   id: "tj-section-overview" },
              { num: "02", label: "Market",     id: "tj-section-market" },
              { num: "03", label: "Entry",      id: "tj-section-entry" },
              { num: "04", label: "Exit",       id: "tj-section-exit" },
              { num: "05", label: "Management", id: "tj-section-management" },
              { num: "06", label: "Psychology", id: "tj-section-psychology" },
              { num: "07", label: "Review",     id: "tj-section-review" },
            ] as const).map(({ num, label, id }) => (
              <button
                key={id}
                type="button"
                onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-medium border-b-2 border-transparent transition-colors whitespace-nowrap ${isDark ? "text-zinc-500 hover:text-zinc-100 hover:border-zinc-500" : "text-neutral-400 hover:text-neutral-800 hover:border-neutral-400"}`}
              >
                <span className={`font-mono text-[10px] font-bold ${isDark ? "text-zinc-700" : "text-neutral-300"}`}>{num}</span>
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ===== MAIN FORM ===== */}
      <main className="max-w-[1500px] mx-auto px-6 pb-24">
        <form
          id="trade-form"
          onSubmit={handleSubmit(onSubmit)}
        >
          <div>
            {/* ======== 01 — TRADE OVERVIEW ======== */}
            <section id="tj-section-overview" className={`pt-8 pb-8 border-b ${isDark ? "border-zinc-800/60" : "border-neutral-100"}`}>
              <div className="flex items-start gap-4 mb-6">
                <span className={`font-mono text-2xl font-bold leading-none select-none ${isDark ? "text-zinc-700" : "text-neutral-300"}`}>01</span>
                <div>
                  <h2 className={`text-xs font-semibold tracking-widest uppercase ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Trade Overview</h2>
                  <p className={`text-xs mt-0.5 ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>What are you trading?</p>
                </div>
              </div>
              <div className="space-y-5">
                {/* Phase selector */}
                <div className={`p-4 rounded-lg border ${isDark ? "bg-blue-950/10 border-blue-900/30" : "bg-blue-50/60 border-blue-200"}`}>
                  <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-4 items-end">
                    <div className="space-y-1.5">
                      <Label htmlFor="phase" className={`text-xs font-semibold tracking-wide uppercase ${isDark ? "text-blue-300" : "text-blue-700"}`}>
                        Trading Phase <span className="text-red-500">*</span>
                      </Label>
                      <Select value={phase} onValueChange={(value: string) => { setPhase(value); setValue("phase", value); }}>
                        <SelectTrigger id="phase" className={`h-9 rounded-lg ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-blue-200 text-neutral-900"}`}>
                          <SelectValue placeholder="Select a trading phase to continue..." />
                        </SelectTrigger>
                        <SelectContent>
                          {phases && phases.length > 0 ? (
                            phases.map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                Phase {p.phaseNumber} ({p.phaseType}) — {p.assetClass} → {p.symbol} → {p.instrument} ({p.maxLotSize} lot max)
                              </SelectItem>
                            ))
                          ) : (
                            <SelectItem value="none" disabled>No phases defined — Go to Settings</SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                      {!phase && <p className={`text-xs ${isDark ? "text-blue-400" : "text-blue-600"}`}>All fields unlock after selecting a phase</p>}
                    </div>
                    {phase && phases && (() => {
                      const sp = phases.find(p => p.id === phase);
                      return sp ? (
                        <div className="flex items-center gap-3">
                          <div className={`px-3 py-2 rounded-lg text-center border ${isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-neutral-200"}`}>
                            <div className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Max Lots</div>
                            <div className={`text-lg font-bold font-mono ${isDark ? "text-zinc-100" : "text-neutral-900"}`}>{sp.maxLotSize}</div>
                          </div>
                          <div className={`px-3 py-2 rounded-lg text-center border ${isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-neutral-200"}`}>
                            <div className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Capital</div>
                            <div className={`text-sm font-bold font-mono ${isDark ? "text-zinc-100" : "text-neutral-900"}`}>₹{formatIndianNumber(sp.startingCapital)}</div>
                          </div>
                          <div className={`px-3 py-2 rounded-lg text-center border ${isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-neutral-200"}`}>
                            <div className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Type</div>
                            <div className={`text-sm font-bold ${isDark ? "text-emerald-300" : "text-emerald-700"}`}>{sp.phaseType}</div>
                          </div>
                        </div>
                      ) : null;
                    })()}
                  </div>
                </div>
                {/* Auto-set + action + based on */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <div className="space-y-1.5">
                    <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>Asset Class</Label>
                    <Input value={assetClass || "—"} disabled className={`h-9 rounded-lg cursor-not-allowed text-sm ${isDark ? "bg-zinc-900 border-zinc-800 text-zinc-500" : "bg-neutral-50 border-neutral-200 text-neutral-500"}`} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>Symbol</Label>
                    <Input value={symbol || "—"} disabled className={`h-9 rounded-lg cursor-not-allowed text-sm font-mono font-semibold ${isDark ? "bg-zinc-900 border-zinc-800 text-zinc-100" : "bg-neutral-50 border-neutral-200 text-neutral-900"}`} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>Instrument</Label>
                    <Input value={instrument || "—"} disabled className={`h-9 rounded-lg cursor-not-allowed text-sm ${isDark ? "bg-zinc-900 border-zinc-800 text-zinc-500" : "bg-neutral-50 border-neutral-200 text-neutral-500"}`} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Action</Label>
                    <Select value={watch("action")} onValueChange={(value) => setValue("action", value)} disabled={!phase}>
                      <SelectTrigger className={`h-9 rounded-lg text-sm font-semibold ${watch("action") === "buy" ? isDark ? "border-emerald-700/60 text-emerald-300 bg-zinc-900" : "border-emerald-300 text-emerald-700 bg-white" : isDark ? "border-red-800/60 text-red-400 bg-zinc-900" : "border-red-300 text-red-700 bg-white"}`}>
                        <SelectValue placeholder="Action" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="buy">Buy</SelectItem>
                        <SelectItem value="sell">Sell</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Based On</Label>
                    <Select value={watch("tradeBasedOn")} onValueChange={(value) => setValue("tradeBasedOn", value)} disabled={!phase}>
                      <SelectTrigger className={`h-9 rounded-lg text-sm ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`}>
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="nifty">NIFTY</SelectItem>
                        <SelectItem value="gift_nifty">GIFT NIFTY</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {/* Setup */}
                <div className="space-y-1.5">
                  <Label htmlFor="setup" className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Setup / Strategy</Label>
                  <Input id="setup" type="text" {...register("setup")} placeholder="e.g., Breakout, Reversal, Momentum" disabled={!phase} className={`h-9 rounded-lg text-sm font-mono ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-600" : "bg-white border-neutral-200 text-neutral-900"}`} />
                </div>
              </div>
            </section>

            {/* ======== 02 — MARKET CONTEXT ======== */}
            <section id="tj-section-market" className={`pt-8 pb-8 border-b ${isDark ? "border-zinc-800/60" : "border-neutral-100"}`}>
              <div className="flex items-start gap-4 mb-6">
                <span className={`font-mono text-2xl font-bold leading-none select-none ${isDark ? "text-zinc-700" : "text-neutral-300"}`}>02</span>
                <div>
                  <h2 className={`text-xs font-semibold tracking-widest uppercase ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Market Context</h2>
                  <p className={`text-xs mt-0.5 ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>Option details and trade plan.</p>
                </div>
              </div>
              <div className="space-y-5">
                {instrument === "Options" && (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="symbolPrice" className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Spot Price</Label>
                      <Input id="symbolPrice" type="number" step="0.05" {...register("symbolPrice")} placeholder="24500" disabled={!phase} className={`h-9 rounded-lg text-sm font-mono ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Option Type</Label>
                      <Select value={optionType} onValueChange={(value: "call" | "put") => { setOptionType(value); setValue("optionType", value); }} disabled={!phase}>
                        <SelectTrigger className={`h-9 rounded-lg text-sm font-semibold ${optionType === "call" ? isDark ? "border-emerald-700/60 text-emerald-300 bg-zinc-900" : "border-emerald-300 text-emerald-700 bg-white" : isDark ? "border-red-800/60 text-red-400 bg-zinc-900" : "border-red-300 text-red-700 bg-white"}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="call">Call (CE)</SelectItem>
                          <SelectItem value="put">Put (PE)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="strikePrice" className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Strike Price</Label>
                      <Input id="strikePrice" type="number" step="0.05" {...register("strikePrice", { required: "Strike price is required" })} placeholder="24500" disabled={!phase} className={`h-9 rounded-lg text-sm font-mono font-semibold ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Moneyness</Label>
                      <div className={`h-9 px-3 border rounded-lg flex items-center justify-center cursor-not-allowed ${isDark ? "bg-zinc-900 border-zinc-800" : "bg-neutral-50 border-neutral-200"}`}>
                        {(() => {
                          const sp = watch("symbolPrice"); const sk = watch("strikePrice");
                          if (!sp || !sk) return <span className={`text-xs ${isDark ? "text-zinc-600" : "text-neutral-400"}`}>—</span>;
                          const spot = parseFloat(sp); const strike = parseFloat(sk);
                          const interval = 50; const diff = strike - spot; const cnt = Math.abs(Math.round(diff / interval));
                          let m = "", c = "";
                          if (Math.abs(diff) < interval / 2) { m = "ATM"; c = "text-blue-500 font-semibold"; }
                          else if (optionType === "call") { if (diff > 0) { m = `${cnt}× OTM`; c = "text-amber-500"; } else { m = `${cnt}× ITM`; c = "text-emerald-500 font-semibold"; } }
                          else { if (diff < 0) { m = `${cnt}× OTM`; c = "text-amber-500"; } else { m = `${cnt}× ITM`; c = "text-emerald-500 font-semibold"; } }
                          return <span className={`text-xs font-mono ${c}`}>{m}</span>;
                        })()}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Expiry Date</Label>
                      <Popover>
                        <PopoverTrigger type="button" className={cn(`flex h-9 w-full items-center justify-start rounded-lg border px-3 text-sm transition-colors ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100 hover:bg-zinc-800" : "bg-white border-neutral-200 text-neutral-900 hover:bg-neutral-50"}`, !watch("expiryDate") && (isDark ? "text-zinc-600" : "text-neutral-400"), !phase && "opacity-50 cursor-not-allowed")} disabled={!phase}>
                          <Calendar className="mr-2 size-3.5 shrink-0" />
                          {watch("expiryDate") ? new Date(watch("expiryDate")).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Select expiry"}
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <CalendarComponent mode="single" selected={watch("expiryDate") ? new Date(watch("expiryDate")) : undefined} onSelect={(date) => { if (date) setValue("expiryDate", formatDateLocal(date)); }} initialFocus />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div className="space-y-1.5">
                      <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>DTE</Label>
                      <div className={`h-9 px-3 border rounded-lg flex items-center justify-center cursor-not-allowed ${isDark ? "bg-zinc-900 border-zinc-800" : "bg-neutral-50 border-neutral-200"}`}>
                        {(() => {
                          const ed = watch("date"); const xd = watch("expiryDate");
                          if (!ed || !xd) return <span className={`text-xs ${isDark ? "text-zinc-600" : "text-neutral-400"}`}>—</span>;
                          const d = Math.ceil((new Date(xd).getTime() - new Date(ed).getTime()) / 86400000);
                          const c = d <= 0 ? "text-red-500" : d <= 7 ? "text-amber-500" : isDark ? "text-zinc-100" : "text-neutral-900";
                          return <span className={`text-xs font-mono font-semibold ${c}`}>{d}d</span>;
                        })()}
                      </div>
                    </div>
                  </div>
                )}
                {/* Planned Trade */}
                <div className={`rounded-lg border ${isDark ? "bg-blue-950/10 border-blue-900/30" : "bg-blue-50/50 border-blue-200"}`}>
                  <div className="flex items-center justify-between px-4 py-3">
                    <div>
                      <span className={`text-xs font-semibold tracking-widest uppercase ${isDark ? "text-blue-300" : "text-blue-800"}`}>Planned Trade</span>
                      <p className={`text-xs mt-0.5 ${isDark ? "text-blue-400/70" : "text-blue-600/70"}`}>Did you plan this trade before entering?</p>
                    </div>
                    <RadioGroup value={watch("isPlanned") ? "yes" : "no"} onValueChange={(value) => setValue("isPlanned", value === "yes")} disabled={!phase} className="flex gap-5">
                      <label htmlFor="planned-yes" className="flex items-center gap-2 cursor-pointer">
                        <RadioGroupItem value="yes" id="planned-yes" disabled={!phase} className="size-4" />
                        <span className={`text-sm font-medium ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Yes</span>
                      </label>
                      <label htmlFor="planned-no" className="flex items-center gap-2 cursor-pointer">
                        <RadioGroupItem value="no" id="planned-no" disabled={!phase} className="size-4" />
                        <span className={`text-sm font-medium ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>No</span>
                      </label>
                    </RadioGroup>
                  </div>
                  {watch("isPlanned") && (
                    <div className={`border-t px-4 py-4 space-y-4 ${isDark ? "border-blue-900/30" : "border-blue-200"}`}>
                      <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="planEntryPrice" className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Plan Entry</Label>
                          <Input id="planEntryPrice" type="number" step="0.05" {...register("planEntryPrice")} placeholder="150" className={`h-9 rounded-lg text-sm font-mono ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`} />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="planExitPrice" className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Plan Target</Label>
                          <Input id="planExitPrice" type="number" step="0.05" {...register("planExitPrice")} placeholder="175" className={`h-9 rounded-lg text-sm font-mono ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`} />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="planStopLoss" className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Plan SL</Label>
                          <Input id="planStopLoss" type="number" step="0.05" {...register("planStopLoss")} placeholder="140" className={`h-9 rounded-lg text-sm font-mono ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`} />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="planLotSize" className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Plan Lots</Label>
                          <Input id="planLotSize" type="number" {...register("planLotSize")} placeholder="1" className={`h-9 rounded-lg text-sm font-mono ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`} />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="planLotUnitSize" className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Plan Lot Size *</Label>
                          <Input id="planLotUnitSize" type="number" {...register("planLotUnitSize")} placeholder="65" className={`h-9 rounded-lg text-sm font-mono ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`} />
                        </div>
                        <div className="space-y-1.5">
                          <Label className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Plan Qty</Label>
                          <Input type="number"
                            value={(() => { const l = watch("planLotSize"); const lu = watch("planLotUnitSize"); if (l && lu) { const q = parseInt(l)*parseInt(lu); if (watch("planQuantity") !== q.toString()) setValue("planQuantity", q.toString()); return q; } return watch("planQuantity") || ""; })()}
                            readOnly disabled placeholder="Auto"
                            className={`h-9 rounded-lg text-sm font-mono font-bold cursor-not-allowed ${isDark ? "bg-zinc-950 border-zinc-800 text-zinc-400" : "bg-neutral-50 border-neutral-200 text-neutral-700"}`}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Plan Action:</span>
                        <RadioGroup value={watch("planAction") || "buy"} onValueChange={(value) => setValue("planAction", value as "buy" | "sell")} className="flex gap-5">
                          <div className="flex items-center gap-2"><RadioGroupItem value="buy" id="plan-action-buy" /><Label htmlFor="plan-action-buy" className={`text-sm font-medium cursor-pointer ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Buy</Label></div>
                          <div className="flex items-center gap-2"><RadioGroupItem value="sell" id="plan-action-sell" /><Label htmlFor="plan-action-sell" className={`text-sm font-medium cursor-pointer ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Sell</Label></div>
                        </RadioGroup>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className={`px-4 py-3 rounded-lg border ${isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-neutral-200"}`}>
                          <div className={`text-xs font-medium mb-1 ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Planned Capital</div>
                          {(() => { const e = watch("planEntryPrice"); const q = watch("planQuantity"); if (e && q) { const c = parseFloat(e)*parseInt(q); return <span className={`text-xl font-mono font-bold ${isDark ? "text-blue-300" : "text-blue-700"}`}>₹{formatIndianNumber(c)}</span>; } return <span className={`text-sm ${isDark ? "text-zinc-600" : "text-neutral-400"}`}>Enter entry & quantity</span>; })()}
                        </div>
                        <div className={`px-4 py-3 rounded-lg border ${isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-neutral-200"}`}>
                          <div className={`text-xs font-medium mb-1 ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Risk : Reward</div>
                          {(() => {
                            const ep = watch("planEntryPrice"); const xp = watch("planExitPrice"); const sl = watch("planStopLoss"); const pa = watch("planAction") || "buy";
                            if (!ep || !xp || !sl) return <span className={`text-sm ${isDark ? "text-zinc-600" : "text-neutral-400"}`}>Enter entry, target & SL</span>;
                            const e = parseFloat(ep); const x = parseFloat(xp); const s = parseFloat(sl);
                            const rew = pa === "buy" ? x - e : e - x; const risk = pa === "buy" ? e - s : s - e;
                            if (risk <= 0) return <span className="text-xs text-red-500 font-medium">Invalid SL</span>;
                            if (rew <= 0) return <span className="text-xs text-amber-500 font-medium">Invalid target</span>;
                            const ratio = rew / risk;
                            return <span className={`text-xl font-mono font-bold ${ratio >= 1.5 ? isDark ? "text-emerald-400" : "text-emerald-600" : ratio >= 1 ? isDark ? "text-amber-400" : "text-amber-600" : isDark ? "text-red-400" : "text-red-600"}`}>1 : {ratio.toFixed(1)}</span>;
                          })()}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* ======== 03 — TRADE ENTRY ======== */}
            <section id="tj-section-entry" className={`pt-8 pb-8 border-b ${isDark ? "border-zinc-800/60" : "border-neutral-100"}`}>
              <div className="flex items-start gap-4 mb-6">
                <span className={`font-mono text-2xl font-bold leading-none select-none ${isDark ? "text-zinc-700" : "text-neutral-300"}`}>03</span>
                <div>
                  <h2 className={`text-xs font-semibold tracking-widest uppercase ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Trade Entry</h2>
                  <p className={`text-xs mt-0.5 ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>When and how did you enter?</p>
                </div>
              </div>
              <div className="space-y-5">
                {/* Entry date / day / time / premium */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="space-y-1.5">
                    <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Entry Date</Label>
                    <Popover>
                      <PopoverTrigger type="button" className={cn(`flex h-9 w-full items-center justify-start rounded-lg border px-3 text-sm transition-colors ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100 hover:bg-zinc-800" : "bg-white border-neutral-200 text-neutral-900 hover:bg-neutral-50"}`, !watch("date") && (isDark ? "text-zinc-600" : "text-neutral-400"))}>
                        <Calendar className="mr-2 size-3.5 shrink-0" />
                        {watch("date") ? new Date(watch("date")).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Select date"}
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <CalendarComponent mode="single" selected={watch("date") ? new Date(watch("date")) : undefined} onSelect={(date) => { if (date) { const formattedDate = formatDateLocal(date); setValue("date", formattedDate); const dayName = date.toLocaleDateString("en-US", { weekday: "long" }); setValue("day", dayName); } }} initialFocus />
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="day" className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Day</Label>
                    <Input id="day" type="text" value={watch("day")} readOnly disabled className={`h-9 rounded-lg text-sm font-semibold cursor-not-allowed ${isDark ? "bg-zinc-900 border-zinc-800 text-zinc-300" : "bg-neutral-50 border-neutral-200 text-neutral-600"}`} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Entry Time</Label>
                    <div className="grid grid-cols-2 gap-2">
                      <Select value={watch("entryTime")?.includes(":") ? watch("entryTime").split(":")[0] : undefined} onValueChange={(hour) => { const min = watch("entryTime")?.includes(":") ? watch("entryTime").split(":")[1] : "00"; setValue("entryTime", `${hour}:${min}`, { shouldValidate: true }); }}>
                        <SelectTrigger className={`h-9 text-sm font-mono rounded-lg ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`}><SelectValue placeholder="HH" /></SelectTrigger>
                        <SelectContent>{Array.from({ length: 24 }, (_, i) => { const h = i.toString().padStart(2, "0"); return <SelectItem key={h} value={h}>{h}</SelectItem>; })}</SelectContent>
                      </Select>
                      <Select value={watch("entryTime")?.includes(":") ? watch("entryTime").split(":")[1] : undefined} onValueChange={(min) => { const hour = watch("entryTime")?.includes(":") ? watch("entryTime").split(":")[0] : "09"; setValue("entryTime", `${hour}:${min}`, { shouldValidate: true }); }}>
                        <SelectTrigger className={`h-9 text-sm font-mono rounded-lg ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`}><SelectValue placeholder="MM" /></SelectTrigger>
                        <SelectContent>{Array.from({ length: 60 }, (_, i) => { const m = i.toString().padStart(2, "0"); return <SelectItem key={m} value={m}>{m}</SelectItem>; })}</SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="entryPremium" className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Entry Premium <span className="text-red-500">*</span></Label>
                    <Input id="entryPremium" type="number" step="0.05" {...register("entryPremium", { required: true })} onChange={(e) => { setValue("entryPremium", e.target.value); setValue("entryPrice", e.target.value); }} placeholder="150.50" className={`h-9 rounded-lg text-sm font-mono font-semibold ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`} />
                  </div>
                </div>
                {/* Position */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="lotSize" className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>No. of Lots</Label>
                    <Input id="lotSize" type="number" {...register("lotSize")} placeholder="1" className={`h-9 rounded-lg text-sm font-mono ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="lotUnitSize" className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Lot Size <span className="text-red-500">*</span></Label>
                    <Input id="lotUnitSize" type="number" {...register("lotUnitSize")} placeholder="65" className={`h-9 rounded-lg text-sm font-mono ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="quantity" className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Quantity</Label>
                    <Input id="quantity" type="number"
                      value={(() => { const lots = watch("lotSize"); const lu = watch("lotUnitSize"); if (lots && lu) { const qty = parseInt(lots)*parseInt(lu); if (watch("quantity") !== qty.toString()) setValue("quantity", qty.toString()); return qty; } return watch("quantity") || ""; })()}
                      readOnly disabled placeholder="Auto"
                      className={`h-9 rounded-lg text-sm font-mono font-bold cursor-not-allowed ${isDark ? "bg-zinc-900 border-zinc-800 text-zinc-400" : "bg-neutral-50 border-neutral-200 text-neutral-700"}`}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Total Invested</Label>
                    <div className={`h-9 px-3 border rounded-lg flex items-center ${isDark ? "bg-zinc-900 border-zinc-800" : "bg-neutral-50 border-neutral-200"}`}>
                      {(() => { const premium = watch("entryPremium"); const qty = watch("quantity"); if (premium && qty) { const cap = parseFloat(premium)*parseInt(qty); if (watch("totalInvested") !== cap.toString()) setValue("totalInvested", cap.toString()); return <span className={`text-sm font-mono font-bold ${isDark ? "text-blue-300" : "text-blue-700"}`}>₹{formatIndianNumber(cap)}</span>; } return <span className={`text-xs ${isDark ? "text-zinc-600" : "text-neutral-400"}`}>—</span>; })()}
                    </div>
                  </div>
                </div>
                {/* Entry Order Type */}
                <div className="space-y-2">
                  <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Entry Order Type</Label>
                  <RadioGroup value={watch("entryOrderType") || ""} onValueChange={(value) => setValue("entryOrderType", value as "limit" | "market")} className="flex gap-6">
                    <div className="flex items-center gap-2"><RadioGroupItem value="market" id="entry-order-market" /><Label htmlFor="entry-order-market" className={`text-sm font-medium cursor-pointer ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Market</Label></div>
                    <div className="flex items-center gap-2"><RadioGroupItem value="limit" id="entry-order-limit" /><Label htmlFor="entry-order-limit" className={`text-sm font-medium cursor-pointer ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Limit</Label></div>
                  </RadioGroup>
                </div>
              </div>
            </section>

            {/* ======== 04 — TRADE EXIT ======== */}
            <section id="tj-section-exit" className={`pt-8 pb-8 border-b ${isDark ? "border-zinc-800/60" : "border-neutral-100"}`}>
              <div className="flex items-start gap-4 mb-6">
                <span className={`font-mono text-2xl font-bold leading-none select-none ${isDark ? "text-zinc-700" : "text-neutral-300"}`}>04</span>
                <div>
                  <h2 className={`text-xs font-semibold tracking-widest uppercase ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Trade Exit</h2>
                  <p className={`text-xs mt-0.5 ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>When and how did you exit?</p>
                </div>
              </div>
              <div className="space-y-5">
                {/* Exit date / day / time / premium */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="space-y-1.5">
                    <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Exit Date</Label>
                    <Popover>
                      <PopoverTrigger type="button" className={cn(`flex h-9 w-full items-center justify-start rounded-lg border px-3 text-sm transition-colors ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100 hover:bg-zinc-800" : "bg-white border-neutral-200 text-neutral-900 hover:bg-neutral-50"}`, !watch("exitDate") && (isDark ? "text-zinc-600" : "text-neutral-400"))}>
                        <Calendar className="mr-2 size-3.5 shrink-0" />
                        {watch("exitDate") ? new Date(watch("exitDate")).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Select date"}
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <CalendarComponent mode="single" selected={watch("exitDate") ? new Date(watch("exitDate")) : undefined} onSelect={(date) => { if (date) { const formattedDate = formatDateLocal(date); setValue("exitDate", formattedDate); const dayName = date.toLocaleDateString("en-US", { weekday: "long" }); setValue("exitDay", dayName); } }} initialFocus />
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="exitDay" className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Day</Label>
                    <Input id="exitDay" type="text" value={watch("exitDay") || ""} readOnly disabled className={`h-9 rounded-lg text-sm font-semibold cursor-not-allowed ${isDark ? "bg-zinc-900 border-zinc-800 text-zinc-300" : "bg-neutral-50 border-neutral-200 text-neutral-600"}`} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Exit Time</Label>
                    <div className="grid grid-cols-2 gap-2">
                      <Select value={watch("exitTime")?.includes(":") ? watch("exitTime").split(":")[0] : undefined} onValueChange={(hour) => { const min = watch("exitTime")?.includes(":") ? watch("exitTime").split(":")[1] : "00"; setValue("exitTime", `${hour}:${min}`, { shouldValidate: true }); }}>
                        <SelectTrigger className={`h-9 text-sm font-mono rounded-lg ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`}><SelectValue placeholder="HH" /></SelectTrigger>
                        <SelectContent>{Array.from({ length: 24 }, (_, i) => { const h = i.toString().padStart(2, "0"); return <SelectItem key={h} value={h}>{h}</SelectItem>; })}</SelectContent>
                      </Select>
                      <Select value={watch("exitTime")?.includes(":") ? watch("exitTime").split(":")[1] : undefined} onValueChange={(min) => { const hour = watch("exitTime")?.includes(":") ? watch("exitTime").split(":")[0] : "09"; setValue("exitTime", `${hour}:${min}`, { shouldValidate: true }); }}>
                        <SelectTrigger className={`h-9 text-sm font-mono rounded-lg ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`}><SelectValue placeholder="MM" /></SelectTrigger>
                        <SelectContent>{Array.from({ length: 60 }, (_, i) => { const m = i.toString().padStart(2, "0"); return <SelectItem key={m} value={m}>{m}</SelectItem>; })}</SelectContent>
                      </Select>
                    </div>
                    {(() => {
                      const entryDate = watch("date"); const entryTime = watch("entryTime"); const exitDate = watch("exitDate"); const exitTime = watch("exitTime");
                      if (entryDate && entryTime && exitDate && exitTime) {
                        const etf = entryTime.includes(":") ? entryTime : "09:15";
                        const xtf = exitTime.includes(":") ? exitTime : "09:15";
                        const entryDT = new Date(`${entryDate}T${etf}:00`);
                        const exitDT = new Date(`${exitDate}T${xtf}:00`);
                        if (!isNaN(entryDT.getTime()) && !isNaN(exitDT.getTime()) && exitDT <= entryDT) {
                          return <p className="text-xs text-red-400 font-medium mt-1">Exit time must be after entry time</p>;
                        }
                      }
                      return null;
                    })()}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="exitPremium" className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Exit Premium</Label>
                    <Input id="exitPremium" type="number" step="0.05" {...register("exitPremium", { required: false, min: { value: 0.05, message: "Exit premium must be greater than 0" } })} onChange={(e) => { setValue("exitPremium", e.target.value); setValue("exitPrice", e.target.value); }} placeholder="160.50" className={`h-9 rounded-lg text-sm font-mono font-semibold ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`} />
                  </div>
                </div>
                {/* Exit order type + context */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Exit Order Type</Label>
                    <RadioGroup value={watch("exitOrderType") || ""} onValueChange={(value) => setValue("exitOrderType", value as "limit" | "market")} className="flex gap-6">
                      <div className="flex items-center gap-2"><RadioGroupItem value="market" id="exit-order-market" /><Label htmlFor="exit-order-market" className={`text-sm font-medium cursor-pointer ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Market</Label></div>
                      <div className="flex items-center gap-2"><RadioGroupItem value="limit" id="exit-order-limit" /><Label htmlFor="exit-order-limit" className={`text-sm font-medium cursor-pointer ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Limit</Label></div>
                    </RadioGroup>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="exitReason" className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Reason for Exit</Label>
                      <Input id="exitReason" type="text" {...register("exitReason")} placeholder="Target hit, SL hit..." className={`h-9 rounded-lg text-sm ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-600" : "bg-white border-neutral-200 text-neutral-900"}`} />
                    </div>
                    <div className="space-y-2">
                      <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Early Exit</Label>
                      <RadioGroup value={watch("earlyExit") === true ? "yes" : watch("earlyExit") === false ? "no" : ""} onValueChange={(value) => setValue("earlyExit", value === "yes")} className="flex gap-6 pt-0.5">
                        <div className="flex items-center gap-2"><RadioGroupItem value="yes" id="early-exit-yes" /><Label htmlFor="early-exit-yes" className={`text-sm font-medium cursor-pointer ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Yes</Label></div>
                        <div className="flex items-center gap-2"><RadioGroupItem value="no" id="early-exit-no" /><Label htmlFor="early-exit-no" className={`text-sm font-medium cursor-pointer ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>No</Label></div>
                      </RadioGroup>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* ======== 05 — TRADE MANAGEMENT ======== */}
            <section id="tj-section-management" className={`pt-8 pb-8 border-b ${isDark ? "border-zinc-800/60" : "border-neutral-100"}`}>
              <div className="flex items-start gap-4 mb-6">
                <span className={`font-mono text-2xl font-bold leading-none select-none ${isDark ? "text-zinc-700" : "text-neutral-300"}`}>05</span>
                <div>
                  <h2 className={`text-xs font-semibold tracking-widest uppercase ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Trade Management</h2>
                  <p className={`text-xs mt-0.5 ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>How did you manage risk during the trade?</p>
                </div>
              </div>
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Was SL Modified?</Label>
                    <RadioGroup value={watch("slModified") === true ? "yes" : watch("slModified") === false ? "no" : ""} onValueChange={(value) => { setValue("slModified", value === "yes"); if (value === "no") { setValue("modifiedSL", ""); setValue("slModificationReason", ""); } }} className="flex gap-6">
                      <div className="flex items-center gap-2"><RadioGroupItem value="yes" id="sl-modified-yes" /><Label htmlFor="sl-modified-yes" className={`text-sm font-medium cursor-pointer ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Yes</Label></div>
                      <div className="flex items-center gap-2"><RadioGroupItem value="no" id="sl-modified-no" /><Label htmlFor="sl-modified-no" className={`text-sm font-medium cursor-pointer ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>No</Label></div>
                    </RadioGroup>
                  </div>
                  <div className="space-y-2">
                    <Label className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Trailing SL</Label>
                    <RadioGroup value={watch("isTrailingSL") === true ? "yes" : watch("isTrailingSL") === false ? "no" : ""} onValueChange={(value) => setValue("isTrailingSL", value === "yes")} className="flex gap-6">
                      <div className="flex items-center gap-2"><RadioGroupItem value="yes" id="trailing-sl-yes" /><Label htmlFor="trailing-sl-yes" className={`text-sm font-medium cursor-pointer ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Yes</Label></div>
                      <div className="flex items-center gap-2"><RadioGroupItem value="no" id="trailing-sl-no" /><Label htmlFor="trailing-sl-no" className={`text-sm font-medium cursor-pointer ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>No</Label></div>
                    </RadioGroup>
                  </div>
                </div>
                {watch("slModified") === true && (
                  <div className={`rounded-lg border px-4 py-4 grid grid-cols-2 gap-4 ${isDark ? "bg-blue-950/10 border-blue-900/30" : "bg-blue-50/50 border-blue-200"}`}>
                    <div className="space-y-1.5">
                      <Label htmlFor="modifiedSL" className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>New Stop Loss <span className="text-red-500">*</span></Label>
                      <Input id="modifiedSL" type="number" step="0.05" {...register("modifiedSL", { required: watch("slModified") === true ? "New stop loss is required" : false })} placeholder="145.00" className={`h-9 rounded-lg text-sm font-mono font-semibold ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="slModificationReason" className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Reason for Modification <span className="text-red-500">*</span></Label>
                      <Input id="slModificationReason" type="text" {...register("slModificationReason", { required: watch("slModified") === true ? "Reason is required" : false })} placeholder="e.g., Price moved favorably" className={`h-9 rounded-lg text-sm ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`} />
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* ======== 06 — TRADE PSYCHOLOGY ======== */}
            <section id="tj-section-psychology" className={`pt-8 pb-8 border-b ${isDark ? "border-zinc-800/60" : "border-neutral-100"}`}>
              <div className="flex items-start gap-4 mb-6">
                <span className={`font-mono text-2xl font-bold leading-none select-none ${isDark ? "text-zinc-700" : "text-neutral-300"}`}>06</span>
                <div>
                  <h2 className={`text-xs font-semibold tracking-widest uppercase ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Trade Psychology</h2>
                  <p className={`text-xs mt-0.5 ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>What were you feeling at each stage?</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Entry */}
                <div className={`rounded-lg border p-4 space-y-3 ${isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-neutral-50 border-neutral-200"}`}>
                  <div className={`text-xs font-semibold tracking-widest uppercase ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Entry</div>
                  <div className="space-y-2">
                    <Select key={`entry-${entryEmotions.length}-${watch("entryEmotions")}`} value={watch("entryEmotions") || ""} onValueChange={(value: string) => { setValue("entryEmotions", value); }}>
                      <SelectTrigger id="entryEmotions" className={`h-9 text-sm rounded-lg ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`}>
                        <SelectValue placeholder="Select emotion" />
                      </SelectTrigger>
                      <SelectContent>
                        {entryEmotions.length === 0 ? <SelectItem value="none" disabled>No emotions configured</SelectItem> : entryEmotions.map((emotion) => <SelectItem key={emotion.id} value={emotion.type}>{emotion.type}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Textarea id="entryEmotionNotes" {...register("entryEmotionNotes")} placeholder="Entry emotion notes..." rows={3} className={`resize-none text-sm rounded-lg ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-600" : "bg-white border-neutral-200 text-neutral-900"}`} />
                  </div>
                </div>
                {/* In-Trade */}
                <div className={`rounded-lg border p-4 space-y-3 ${isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-neutral-50 border-neutral-200"}`}>
                  <div className={`text-xs font-semibold tracking-widest uppercase ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>In-Trade</div>
                  <div className="space-y-2">
                    <Select key={`intrade-${inTradeEmotions.length}-${watch("inTradeEmotions")}`} value={watch("inTradeEmotions") || ""} onValueChange={(value: string) => { setValue("inTradeEmotions", value); }}>
                      <SelectTrigger id="inTradeEmotions" className={`h-9 text-sm rounded-lg ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`}>
                        <SelectValue placeholder="Select emotion" />
                      </SelectTrigger>
                      <SelectContent>
                        {inTradeEmotions.length === 0 ? <SelectItem value="none" disabled>No emotions configured</SelectItem> : inTradeEmotions.map((emotion) => <SelectItem key={emotion.id} value={emotion.type}>{emotion.type}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Textarea id="inTradeEmotionNotes" {...register("inTradeEmotionNotes")} placeholder="In-trade emotion notes..." rows={3} className={`resize-none text-sm rounded-lg ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-600" : "bg-white border-neutral-200 text-neutral-900"}`} />
                  </div>
                </div>
                {/* Exit */}
                <div className={`rounded-lg border p-4 space-y-3 ${isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-neutral-50 border-neutral-200"}`}>
                  <div className={`text-xs font-semibold tracking-widest uppercase ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Exit</div>
                  <div className="space-y-2">
                    <Select key={`exit-${exitEmotions.length}-${watch("exitEmotions")}`} value={watch("exitEmotions") || ""} onValueChange={(value: string) => { setValue("exitEmotions", value); }}>
                      <SelectTrigger id="exitEmotions" className={`h-9 text-sm rounded-lg ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`}>
                        <SelectValue placeholder="Select emotion" />
                      </SelectTrigger>
                      <SelectContent>
                        {exitEmotions.length === 0 ? <SelectItem value="none" disabled>No emotions configured</SelectItem> : exitEmotions.map((emotion) => <SelectItem key={emotion.id} value={emotion.type}>{emotion.type}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Textarea id="exitEmotionNotes" {...register("exitEmotionNotes")} placeholder="Exit emotion notes..." rows={3} className={`resize-none text-sm rounded-lg ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-600" : "bg-white border-neutral-200 text-neutral-900"}`} />
                  </div>
                </div>
                {/* Post-Exit */}
                <div className={`rounded-lg border p-4 space-y-3 ${isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-neutral-50 border-neutral-200"}`}>
                  <div className={`text-xs font-semibold tracking-widest uppercase ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Post-Exit</div>
                  <div className="space-y-2">
                    <Select key={`postexit-${postExitEmotions.length}-${watch("postExitEmotions")}`} value={watch("postExitEmotions") || ""} onValueChange={(value: string) => { setValue("postExitEmotions", value); }}>
                      <SelectTrigger id="postExitEmotions" className={`h-9 text-sm rounded-lg ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100" : "bg-white border-neutral-200 text-neutral-900"}`}>
                        <SelectValue placeholder="Select emotion" />
                      </SelectTrigger>
                      <SelectContent>
                        {postExitEmotions.length === 0 ? <SelectItem value="none" disabled>No emotions configured</SelectItem> : postExitEmotions.map((emotion) => <SelectItem key={emotion.id} value={emotion.type}>{emotion.type}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Textarea id="postExitEmotionNotes" {...register("postExitEmotionNotes")} placeholder="Post-exit reflections..." rows={3} className={`resize-none text-sm rounded-lg ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-600" : "bg-white border-neutral-200 text-neutral-900"}`} />
                  </div>
                </div>
              </div>
            </section>

            {/* ======== 07 — TRADE REVIEW ======== */}
            <section id="tj-section-review" className="pt-8 pb-8">
              <div className="flex items-start gap-4 mb-6">
                <span className={`font-mono text-2xl font-bold leading-none select-none ${isDark ? "text-zinc-700" : "text-neutral-300"}`}>07</span>
                <div>
                  <h2 className={`text-xs font-semibold tracking-widest uppercase ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>Trade Review</h2>
                  <p className={`text-xs mt-0.5 ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>Performance, risk, and your personal assessment.</p>
                </div>
              </div>
              <div className="space-y-6">
                {/* Performance metrics */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {(() => {
                    const ep = watch("entryPremium"); const xp = watch("exitPremium"); const ls = watch("lotSize"); const lu = watch("lotUnitSize"); const act = watch("action");
                    if (!ep || !xp) return null;
                    const entry = parseFloat(ep); const exit = parseFloat(xp);
                    if (isNaN(entry) || isNaN(exit)) return null;
                    const pts = act === "buy" ? exit - entry : entry - exit;
                    const invested = ls && lu ? entry * parseFloat(ls) * parseFloat(lu) : null;
                    const pnl = ls && lu ? pts * parseFloat(ls) * parseFloat(lu) : null;
                    const ret = invested && invested !== 0 ? ((pnl || 0) / invested) * 100 : null;
                    const isProfit = pts >= 0;
                    const colors = isProfit ? isDark ? "bg-emerald-950/30 border-emerald-800/50 text-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-700" : isDark ? "bg-red-950/30 border-red-800/50 text-red-300" : "bg-red-50 border-red-200 text-red-700";
                    return (
                      <>
                        <div className="space-y-1.5">
                          <div className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Pts / Lot</div>
                          <div className={`px-3 py-2 rounded-lg border font-mono text-sm font-semibold ${colors}`}>{pts >= 0 ? "+" : ""}{pts.toFixed(2)}</div>
                        </div>
                        {pnl !== null && (
                          <div className="space-y-1.5">
                            <div className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>P&L</div>
                            <div className={`px-3 py-2 rounded-lg border font-mono text-base font-bold ${colors}`}>{pnl >= 0 ? "+" : ""}₹{formatIndianNumber(pnl)}</div>
                          </div>
                        )}
                        {ret !== null && (
                          <div className="space-y-1.5">
                            <div className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Return %</div>
                            <div className={`px-3 py-2 rounded-lg border font-mono text-sm font-semibold ${colors}`}>{ret >= 0 ? "+" : ""}{ret.toFixed(2)}%</div>
                          </div>
                        )}
                        {invested !== null && (
                          <div className="space-y-1.5">
                            <div className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Invested</div>
                            <div className={`px-3 py-2 rounded-lg border font-mono text-sm ${isDark ? "bg-blue-950/30 border-blue-800/50 text-blue-300" : "bg-blue-50 border-blue-200 text-blue-700"}`}>₹{formatIndianNumber(invested)}</div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
                {/* Risk analysis */}
                <div className="grid grid-cols-3 gap-3">
                  {(() => {
                    const ep = watch("entryPremium"); const xp = watch("exitPremium"); const sl = watch("planStopLoss"); const act = watch("action");
                    if (!ep) return null;
                    const entry = parseFloat(ep);
                    const exitVal = xp ? parseFloat(xp) : null;
                    const stopVal = sl ? parseFloat(sl) : null;
                    const actualReward = exitVal !== null ? (act === "buy" ? exitVal - entry : entry - exitVal) : null;
                    const actualRisk = stopVal !== null ? (act === "buy" ? entry - stopVal : stopVal - entry) : null;
                    const actualRR = actualRisk && actualRisk !== 0 && actualReward !== null ? actualReward / actualRisk : null;
                    return (
                      <>
                        {actualRisk !== null && (
                          <div className="space-y-1.5">
                            <div className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Actual Risk</div>
                            <div className={`px-3 py-2 rounded-lg border font-mono text-sm ${isDark ? "bg-red-950/30 border-red-800/50 text-red-300" : "bg-red-50 border-red-200 text-red-700"}`}>{actualRisk.toFixed(2)}</div>
                          </div>
                        )}
                        {actualReward !== null && (
                          <div className="space-y-1.5">
                            <div className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Actual Reward</div>
                            <div className={`px-3 py-2 rounded-lg border font-mono text-sm ${actualReward >= 0 ? isDark ? "bg-emerald-950/30 border-emerald-800/50 text-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-700" : isDark ? "bg-red-950/30 border-red-800/50 text-red-300" : "bg-red-50 border-red-200 text-red-700"}`}>{actualReward >= 0 ? "+" : ""}{actualReward.toFixed(2)}</div>
                          </div>
                        )}
                        {actualRR !== null && (
                          <div className="space-y-1.5">
                            <div className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Actual R:R</div>
                            <div className={`px-3 py-2 rounded-lg border font-mono text-sm ${actualRR >= 1 ? isDark ? "bg-emerald-950/30 border-emerald-800/50 text-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-700" : actualRR > 0 ? isDark ? "bg-amber-950/30 border-amber-800/50 text-amber-300" : "bg-amber-50 border-amber-200 text-amber-700" : isDark ? "bg-red-950/30 border-red-800/50 text-red-300" : "bg-red-50 border-red-200 text-red-700"}`}>1:{actualRR.toFixed(2)}</div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
                {/* Plan vs Actual */}
                {watch("isPlanned") && (
                  <div className={`rounded-lg border px-4 py-4 space-y-3 ${isDark ? "bg-purple-950/10 border-purple-900/30" : "bg-purple-50/50 border-purple-200"}`}>
                    <div className={`text-xs font-semibold tracking-widest uppercase ${isDark ? "text-purple-400" : "text-purple-700"}`}>Plan vs Actual</div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <div className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>Entry Plan → Actual</div>
                        <div className="flex items-center gap-1">
                          <span className={`flex-1 text-center px-2 py-1.5 rounded border font-mono text-xs ${isDark ? "bg-zinc-900 border-zinc-800 text-zinc-400" : "bg-white border-neutral-200 text-neutral-500"}`}>{watch("planEntryPrice") || "—"}</span>
                          <span className={`text-xs ${isDark ? "text-zinc-600" : "text-neutral-400"}`}>→</span>
                          <span className={`flex-1 text-center px-2 py-1.5 rounded border font-mono text-xs ${isDark ? "bg-zinc-900 border-blue-800/50 text-blue-300" : "bg-blue-50 border-blue-200 text-blue-700"}`}>{watch("entryPremium") || "—"}</span>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>Exit Plan → Actual</div>
                        <div className="flex items-center gap-1">
                          <span className={`flex-1 text-center px-2 py-1.5 rounded border font-mono text-xs ${isDark ? "bg-zinc-900 border-zinc-800 text-zinc-400" : "bg-white border-neutral-200 text-neutral-500"}`}>{watch("planExitPrice") || "—"}</span>
                          <span className={`text-xs ${isDark ? "text-zinc-600" : "text-neutral-400"}`}>→</span>
                          <span className={`flex-1 text-center px-2 py-1.5 rounded border font-mono text-xs ${isDark ? "bg-zinc-900 border-blue-800/50 text-blue-300" : "bg-blue-50 border-blue-200 text-blue-700"}`}>{watch("exitPremium") || "—"}</span>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>Lots Plan → Actual</div>
                        <div className="flex items-center gap-1">
                          <span className={`flex-1 text-center px-2 py-1.5 rounded border font-mono text-xs ${isDark ? "bg-zinc-900 border-zinc-800 text-zinc-400" : "bg-white border-neutral-200 text-neutral-500"}`}>{watch("planLotSize") || "—"}</span>
                          <span className={`text-xs ${isDark ? "text-zinc-600" : "text-neutral-400"}`}>→</span>
                          <span className={`flex-1 text-center px-2 py-1.5 rounded border font-mono text-xs ${isDark ? "bg-zinc-900 border-blue-800/50 text-blue-300" : "bg-blue-50 border-blue-200 text-blue-700"}`}>{watch("lotSize") || "—"}</span>
                        </div>
                      </div>
                      {(() => {
                        const pev = watch("planEntryPrice"); const pxv = watch("planExitPrice"); const pslv = watch("planStopLoss"); const pav = watch("planAction") || watch("action");
                        const ev = watch("entryPremium"); const xv = watch("exitPremium"); const av = watch("action");
                        if (!pev || !pxv || !pslv || !ev || !xv) return null;
                        const pe = parseFloat(pev); const px = parseFloat(pxv); const ps = parseFloat(pslv);
                        const e = parseFloat(ev); const x = parseFloat(xv);
                        const planRew = pav === "buy" ? px - pe : pe - px; const planRisk = pav === "buy" ? pe - ps : ps - pe;
                        const planRR = planRisk > 0 ? planRew / planRisk : 0;
                        const actRew = av === "buy" ? x - e : e - x; const actRisk = av === "buy" ? e - ps : ps - e;
                        const actRR = actRisk > 0 ? actRew / actRisk : 0;
                        return (
                          <div className="space-y-1">
                            <div className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>R:R Plan → Actual</div>
                            <div className="flex items-center gap-1">
                              <span className={`flex-1 text-center px-2 py-1.5 rounded border font-mono text-xs ${isDark ? "bg-zinc-900 border-zinc-800 text-zinc-400" : "bg-white border-neutral-200 text-neutral-500"}`}>1:{planRR.toFixed(2)}</span>
                              <span className={`text-xs ${isDark ? "text-zinc-600" : "text-neutral-400"}`}>→</span>
                              <span className={`flex-1 text-center px-2 py-1.5 rounded border font-mono text-xs ${actRR >= planRR ? isDark ? "bg-emerald-950/30 border-emerald-800/50 text-emerald-300" : "bg-emerald-50 border-emerald-200 text-emerald-700" : isDark ? "bg-red-950/30 border-red-800/50 text-red-300" : "bg-red-50 border-red-200 text-red-700"}`}>1:{actRR.toFixed(2)}</span>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}
                {/* Notes */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="notes" className={`text-xs font-medium tracking-wide uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Notes</Label>
                    {(() => {
                      const entryDateStr = watch("date");
                      if (!entryDateStr) return null;
                      const [y, m, d] = entryDateStr.split("-").map(Number);
                      const parsed = new Date(y, m - 1, d);
                      if (isNaN(parsed.getTime())) return null;
                      const displayDate = parsed.toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      });
                      return (
                        <a
                          href={`/daily-journal/${entryDateStr}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Open Daily Journal for ${displayDate} in a new tab`}
                          className={`inline-flex items-center gap-1 text-xs font-medium transition-colors ${
                            isDark
                              ? "text-blue-400 hover:text-blue-300"
                              : "text-blue-600 hover:text-blue-700"
                          } hover:underline`}
                        >
                          <span>Open Daily Journal ({displayDate})</span>
                          <ExternalLink className="size-3.5" />
                        </a>
                      );
                    })()}
                  </div>
                  <Textarea id="notes" {...register("notes")} placeholder="Trade rationale, market conditions, lessons learned..." rows={5} className={`resize-none text-sm rounded-lg ${isDark ? "bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-600" : "bg-white border-neutral-200 text-neutral-900"}`} />
                </div>

                {/* Chart Attachments */}
                <div className="space-y-3">
                  <div className={`text-xs font-semibold tracking-widest uppercase ${isDark ? "text-zinc-400" : "text-neutral-600"}`}>Chart Attachments</div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {/* Symbol Chart */}
                    <div className="space-y-1.5">
                      <Label htmlFor="symbolChart" className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-500"}`}>Symbol Chart</Label>
                      {symbolChart ? (
                        <div className="relative group/chart overflow-hidden rounded-lg border" style={{ borderColor: isDark ? "rgb(63,63,70)" : "rgb(212,212,212)" }}>
                          <img src={symbolChart} alt="Symbol Chart" className="w-full h-28 object-cover cursor-zoom-in" onClick={() => openTjLightbox("symbol")} />
                          <div className="absolute inset-0 bg-black/0 group-hover/chart:bg-black/20 transition-colors pointer-events-none" />
                          <button type="button" className="absolute top-1 right-1 bg-black/60 hover:bg-red-600 text-white rounded p-1 transition-colors" onClick={() => removeChart("symbol")}><XIcon className="size-3" /></button>
                        </div>
                      ) : (
                        <div className="relative">
                          <input type="file" id="symbolChart" accept="image/png, image/jpeg, image/jpg" onChange={(e) => { const file = e.target.files?.[0]; if (file) handleChartUpload(file, "symbol"); }} className="hidden" />
                          <label htmlFor="symbolChart" onMouseEnter={() => { pasteChartTargetRef.current = "symbol"; }} onMouseLeave={() => { pasteChartTargetRef.current = null; }} className={`flex flex-col items-center justify-center h-28 rounded-lg border-2 border-dashed cursor-pointer transition-colors ${isDark ? "border-zinc-700 bg-zinc-900 hover:border-blue-500 hover:bg-zinc-800" : "border-neutral-300 bg-white hover:border-blue-400 hover:bg-blue-50/30"}`}>
                            <Plus className={`size-5 mb-1 ${isDark ? "text-zinc-500" : "text-neutral-400"}`} />
                            <span className={`text-xs ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Upload Chart</span>
                            <span className={`text-xs mt-0.5 ${isDark ? "text-zinc-600" : "text-neutral-400"}`}>or Ctrl+V to paste</span>
                          </label>
                        </div>
                      )}
                    </div>
                    {/* Gift Nifty Chart */}
                    <div className="space-y-1.5">
                      <Label htmlFor="giftNiftyChart" className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-500"}`}>Gift Nifty Chart</Label>
                      {giftNiftyChart ? (
                        <div className="relative group/chart overflow-hidden rounded-lg border" style={{ borderColor: isDark ? "rgb(63,63,70)" : "rgb(212,212,212)" }}>
                          <img src={giftNiftyChart} alt="Gift Nifty Chart" className="w-full h-28 object-cover cursor-zoom-in" onClick={() => openTjLightbox("gift")} />
                          <div className="absolute inset-0 bg-black/0 group-hover/chart:bg-black/20 transition-colors pointer-events-none" />
                          <button type="button" className="absolute top-1 right-1 bg-black/60 hover:bg-red-600 text-white rounded p-1 transition-colors" onClick={() => removeChart("gift")}><XIcon className="size-3" /></button>
                        </div>
                      ) : (
                        <div className="relative">
                          <input type="file" id="giftNiftyChart" accept="image/png, image/jpeg, image/jpg" onChange={(e) => { const file = e.target.files?.[0]; if (file) handleChartUpload(file, "gift"); }} className="hidden" />
                          <label htmlFor="giftNiftyChart" onMouseEnter={() => { pasteChartTargetRef.current = "gift"; }} onMouseLeave={() => { pasteChartTargetRef.current = null; }} className={`flex flex-col items-center justify-center h-28 rounded-lg border-2 border-dashed cursor-pointer transition-colors ${isDark ? "border-zinc-700 bg-zinc-900 hover:border-blue-500 hover:bg-zinc-800" : "border-neutral-300 bg-white hover:border-blue-400 hover:bg-blue-50/30"}`}>
                            <Plus className={`size-5 mb-1 ${isDark ? "text-zinc-500" : "text-neutral-400"}`} />
                            <span className={`text-xs ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Upload Chart</span>
                            <span className={`text-xs mt-0.5 ${isDark ? "text-zinc-600" : "text-neutral-400"}`}>or Ctrl+V to paste</span>
                          </label>
                        </div>
                      )}
                    </div>
                    {/* Call Chart */}
                    <div className="space-y-1.5">
                      <Label htmlFor="callChart" className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-500"}`}>Call Option Chart</Label>
                      {callChart ? (
                        <div className="relative group/chart overflow-hidden rounded-lg border" style={{ borderColor: isDark ? "rgb(63,63,70)" : "rgb(212,212,212)" }}>
                          <img src={callChart} alt="Call Chart" className="w-full h-28 object-cover cursor-zoom-in" onClick={() => openTjLightbox("call")} />
                          <div className="absolute inset-0 bg-black/0 group-hover/chart:bg-black/20 transition-colors pointer-events-none" />
                          <button type="button" className="absolute top-1 right-1 bg-black/60 hover:bg-red-600 text-white rounded p-1 transition-colors" onClick={() => removeChart("call")}><XIcon className="size-3" /></button>
                        </div>
                      ) : (
                        <div className="relative">
                          <input type="file" id="callChart" accept="image/png, image/jpeg, image/jpg" onChange={(e) => { const file = e.target.files?.[0]; if (file) handleChartUpload(file, "call"); }} className="hidden" />
                          <label htmlFor="callChart" onMouseEnter={() => { pasteChartTargetRef.current = "call"; }} onMouseLeave={() => { pasteChartTargetRef.current = null; }} className={`flex flex-col items-center justify-center h-28 rounded-lg border-2 border-dashed cursor-pointer transition-colors ${isDark ? "border-zinc-700 bg-zinc-900 hover:border-blue-500 hover:bg-zinc-800" : "border-neutral-300 bg-white hover:border-blue-400 hover:bg-blue-50/30"}`}>
                            <Plus className={`size-5 mb-1 ${isDark ? "text-zinc-500" : "text-neutral-400"}`} />
                            <span className={`text-xs ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Upload Chart</span>
                            <span className={`text-xs mt-0.5 ${isDark ? "text-zinc-600" : "text-neutral-400"}`}>or Ctrl+V to paste</span>
                          </label>
                        </div>
                      )}
                    </div>
                    {/* Put Chart */}
                    <div className="space-y-1.5">
                      <Label htmlFor="putChart" className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-500"}`}>Put Option Chart</Label>
                      {putChart ? (
                        <div className="relative group/chart overflow-hidden rounded-lg border" style={{ borderColor: isDark ? "rgb(63,63,70)" : "rgb(212,212,212)" }}>
                          <img src={putChart} alt="Put Chart" className="w-full h-28 object-cover cursor-zoom-in" onClick={() => openTjLightbox("put")} />
                          <div className="absolute inset-0 bg-black/0 group-hover/chart:bg-black/20 transition-colors pointer-events-none" />
                          <button type="button" className="absolute top-1 right-1 bg-black/60 hover:bg-red-600 text-white rounded p-1 transition-colors" onClick={() => removeChart("put")}><XIcon className="size-3" /></button>
                        </div>
                      ) : (
                        <div className="relative">
                          <input type="file" id="putChart" accept="image/png, image/jpeg, image/jpg" onChange={(e) => { const file = e.target.files?.[0]; if (file) handleChartUpload(file, "put"); }} className="hidden" />
                          <label htmlFor="putChart" onMouseEnter={() => { pasteChartTargetRef.current = "put"; }} onMouseLeave={() => { pasteChartTargetRef.current = null; }} className={`flex flex-col items-center justify-center h-28 rounded-lg border-2 border-dashed cursor-pointer transition-colors ${isDark ? "border-zinc-700 bg-zinc-900 hover:border-blue-500 hover:bg-zinc-800" : "border-neutral-300 bg-white hover:border-blue-400 hover:bg-blue-50/30"}`}>
                            <Plus className={`size-5 mb-1 ${isDark ? "text-zinc-500" : "text-neutral-400"}`} />
                            <span className={`text-xs ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>Upload Chart</span>
                            <span className={`text-xs mt-0.5 ${isDark ? "text-zinc-600" : "text-neutral-400"}`}>or Ctrl+V to paste</span>
                          </label>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>

          </div>
        </form>
      </main>

      {/* ===== STICKY BOTTOM ACTION BAR ===== */}
      <div className={`fixed bottom-0 left-0 right-0 z-40 border-t ${isDark ? "bg-zinc-950/95 border-zinc-800/60 backdrop-blur" : "bg-white/95 border-neutral-200 backdrop-blur"}`}>
        <div className="max-w-[1500px] mx-auto px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {isFormDirty && (
              <span className={`flex items-center gap-1.5 text-xs font-medium ${isDark ? "text-amber-400" : "text-amber-600"}`}>
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-amber-500" />
                </span>
                Unsaved changes
              </span>
            )}
            <span className={`text-xs ${isDark ? "text-zinc-500" : "text-neutral-400"}`}>
              Trade #{editTradeId ? trades.findIndex((t) => t.id === editTradeId) + 1 : trades.length + 1}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {editTradeId ? (
              <>
                <Button type="button" variant="outline" onClick={handleCancelEdit} className={`h-8 px-4 rounded-lg text-sm font-medium ${isDark ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800" : "border-neutral-200 text-neutral-600 hover:bg-neutral-50"}`}>
                  Cancel
                </Button>
                <Button type="submit" form="trade-form" disabled={isSubmitting} className={`h-8 px-5 rounded-lg text-sm font-semibold ${isDark ? "bg-blue-600 hover:bg-blue-500 text-white" : "bg-neutral-900 hover:bg-neutral-800 text-white"}`}>
                  {isSubmitting ? "Saving..." : "Update Trade"}
                </Button>
              </>
            ) : (
              <>
                <Button type="button" variant="outline" onClick={() => { reset(); setPhase(""); setOptionType("call"); setAction("buy"); setAssetClass(""); setInstrument(""); setSymbol(""); setSymbolChart(""); setGiftNiftyChart(""); setCallChart(""); setPutChart(""); }} disabled={isResetting} className={`h-8 px-4 rounded-lg text-sm font-medium ${isDark ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800" : "border-neutral-200 text-neutral-600 hover:bg-neutral-50"}`}>
                  Reset
                </Button>
                <Button type="submit" form="trade-form" disabled={isSubmitting} className={`h-8 px-5 rounded-lg text-sm font-semibold ${isDark ? "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-950/30" : "bg-neutral-900 hover:bg-neutral-800 text-white"}`}>
                  {isSubmitting ? "Saving..." : "Save Trade"}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Chart Lightbox */}
      {tjLightbox && (
        <div className="fixed inset-0 bg-black/90 z-50 flex flex-col items-center justify-center" onClick={() => setTjLightbox(null)}>
          {/* Toolbar */}
          <div className="absolute top-4 left-0 right-0 flex items-center justify-between px-6 z-10" onClick={e => e.stopPropagation()}>
            <span className="text-white/70 text-sm">{tjLightbox.images[tjLightbox.index].label}</span>
            <div className="flex items-center gap-2">
              <button onClick={() => setTjLbZoom(z => Math.max(z - 0.5, 1))} className="bg-white/10 hover:bg-white/20 text-white rounded p-1.5 transition-colors"><ZoomOut className="size-4" /></button>
              <span className="text-white/70 text-xs w-12 text-center">{Math.round(tjLbZoom * 100)}%</span>
              <button onClick={() => setTjLbZoom(z => Math.min(z + 0.5, 5))} className="bg-white/10 hover:bg-white/20 text-white rounded p-1.5 transition-colors"><ZoomIn className="size-4" /></button>
              <button onClick={() => { setTjLbZoom(1); setTjLbPan({ x: 0, y: 0 }); }} className="bg-white/10 hover:bg-white/20 text-white rounded px-2 py-1.5 text-xs transition-colors">Reset</button>
              <button onClick={() => setTjLightbox(null)} className="bg-white/10 hover:bg-white/20 text-white rounded p-1.5 transition-colors ml-2"><XIcon className="size-4" /></button>
            </div>
          </div>

          {/* Image area */}
          <div
            className="overflow-hidden flex items-center justify-center"
            style={{ cursor: tjLbZoom > 1 ? "grab" : "zoom-in", width: "100vw", height: "100vh" }}
            onClick={e => { e.stopPropagation(); if (tjLbZoom === 1) setTjLbZoom(2); }}
            onWheel={e => { e.stopPropagation(); const delta = e.deltaY < 0 ? 0.25 : -0.25; setTjLbZoom(z => { const next = Math.min(Math.max(z + delta, 1), 5); if (next === 1) setTjLbPan({ x: 0, y: 0 }); return next; }); }}
            onMouseDown={e => { if (tjLbZoom <= 1) return; e.preventDefault(); tjLbDragRef.current = { startX: e.clientX, startY: e.clientY, panX: tjLbPan.x, panY: tjLbPan.y }; }}
            onMouseMove={e => { if (!tjLbDragRef.current) return; setTjLbPan({ x: tjLbDragRef.current.panX + (e.clientX - tjLbDragRef.current.startX), y: tjLbDragRef.current.panY + (e.clientY - tjLbDragRef.current.startY) }); }}
            onMouseUp={() => { tjLbDragRef.current = null; }}
            onMouseLeave={() => { tjLbDragRef.current = null; }}
          >
            <img
              src={tjLightbox.images[tjLightbox.index].url}
              alt={tjLightbox.images[tjLightbox.index].label}
              draggable={false}
              style={{ transform: `scale(${tjLbZoom}) translate(${tjLbPan.x / tjLbZoom}px, ${tjLbPan.y / tjLbZoom}px)`, transition: tjLbDragRef.current ? "none" : "transform 0.15s ease", maxHeight: "88vh", maxWidth: "90vw" }}
              className="object-contain rounded-lg shadow-2xl"
            />
          </div>

          {/* Prev / Next */}
          {tjLightbox.images.length > 1 && (
            <>
              <button
                className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 text-white rounded-full p-2 transition-colors"
                onClick={e => { e.stopPropagation(); setTjLightbox(prev => prev ? { ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length } : null); }}
              >
                <ChevronLeft className="size-6" />
              </button>
              <button
                className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 text-white rounded-full p-2 transition-colors"
                onClick={e => { e.stopPropagation(); setTjLightbox(prev => prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null); }}
              >
                <ChevronRight className="size-6" />
              </button>
            </>
          )}

          {/* Bottom label */}
          <div className="absolute bottom-6 left-0 right-0 flex flex-col items-center gap-1 pointer-events-none">
            <span className="text-white font-medium text-sm tracking-wide uppercase">
              {tjLightbox.images[tjLightbox.index].label}
              {tjLightbox.images.length > 1 && (
                <span className="text-white/50 font-normal normal-case ml-2">{tjLightbox.index + 1}/{tjLightbox.images.length}</span>
              )}
            </span>
            <span className="text-white/40 text-xs">Scroll to zoom · Drag to pan · 0 to reset</span>
            {tjLightbox.images.length > 1 && (
              <div className="flex gap-2 mt-1 pointer-events-auto">
                {tjLightbox.images.map((_, i) => (
                  <button key={i} onClick={e => { e.stopPropagation(); setTjLightbox(prev => prev ? { ...prev, index: i } : null); }} className={`w-2 h-2 rounded-full transition-colors ${i === tjLightbox.index ? "bg-white" : "bg-white/30"}`} />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default TradeJournal;