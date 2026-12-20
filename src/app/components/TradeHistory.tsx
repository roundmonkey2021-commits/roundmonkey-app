import { useState, useRef, useMemo, useEffect } from "react";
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
} from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { useTrades, Trade } from "../hooks/useTrades";
import { useSettings } from "../hooks/useSettings";
import { useTradingPhases } from "../hooks/useTradingPhases";
import { useTheme } from "../hooks/useTheme";
import { useAuth } from "../contexts/AuthContext";
import { calculatePnL } from "../utils/tradeCalculations";
import {
  CSVValidationDialog,
  ValidationError,
  CSVValidationResult,
} from "./CSVValidationDialog";

export function TradeHistory() {
  const { user, loading, isReady } = useAuth();
  const {
    trades: allTrades,
    loadTrades,
    deleteTrade,
    bulkAddTrades,
    bulkDeleteAllTrades,
  } = useTrades();
  const { settings } = useSettings();
  const { phases, loadPhases } = useTradingPhases();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const isDark = theme === "dark";

  // Load trades and phases when authenticated and session is ready
  useEffect(() => {
    if (!loading && user && isReady) {
      loadTrades();
      loadPhases();
    }
  }, [user, loading, isReady]);

  // Ref for file input
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const TRADES_PER_PAGE = 50;

  // Filter to only show NIFTY trades (exclude BANKNIFTY, FINNIFTY, MIDCPNIFTY)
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

  // Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState<"all" | "today" | "week" | "month">("all");
  const [setupFilter, setSetupFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "win" | "loss" | "open">("all");
  const [optionTypeFilter, setOptionTypeFilter] = useState<"all" | "call" | "put">("all");
  const [phaseFilter, setPhaseFilter] = useState<string>("all");

  // Extract unique setups from trades
  const uniqueSetups = useMemo(() => {
    const setups = new Set<string>();
    trades.forEach((t) => {
      if (t.setup?.trim()) setups.add(t.setup.trim());
    });
    return Array.from(setups).sort();
  }, [trades]);

  // Apply all active filters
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

  const resetFilters = () => {
    setSearchQuery("");
    setDateFilter("all");
    setSetupFilter("all");
    setStatusFilter("all");
    setOptionTypeFilter("all");
    setPhaseFilter("all");
    setCurrentPage(1);
  };

  // Calculate total pages
  const totalPages = Math.ceil(filteredTrades.length / TRADES_PER_PAGE);

  // Reset to page 1 if current page is out of bounds
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    } else if (filteredTrades.length === 0) {
      setCurrentPage(1);
    }
  }, [filteredTrades.length, currentPage, totalPages]);


  // State to track which symbols are expanded
  const [expandedSymbols, setExpandedSymbols] = useState<{
    [key: string]: boolean;
  }>({});
  // State to track which individual trades are expanded to show details
  const [expandedTrades, setExpandedTrades] = useState<{
    [key: string]: boolean;
  }>({});
  // State for sorting
  const [sortOrder, setSortOrder] = useState<
    "asc" | "desc" | null
  >(null);
  // Lightbox state
  const [lightbox, setLightbox] = useState<{ images: { url: string; label: string }[]; index: number } | null>(null);
  const [lbZoom, setLbZoom] = useState(1);
  const [lbPan, setLbPan] = useState({ x: 0, y: 0 });
  const lbDragRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);
  // State for CSV validation
  const [showTradeValidation, setShowTradeValidation] =
    useState(false);
  const [tradeValidationResult, setTradeValidationResult] =
    useState<CSVValidationResult | null>(null);
  const [pendingTrades, setPendingTrades] = useState<Trade[]>(
    [],
  );
  // State for operation loading states
  const [isImporting, setIsImporting] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  // Reset zoom when lightbox image changes
  useEffect(() => { setLbZoom(1); setLbPan({ x: 0, y: 0 }); }, [lightbox?.index]);

  // Keyboard navigation for lightbox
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

  // Function to sort trades by entry date and time
  const sortTradesByDateTime = (tradesToSort: Trade[]) => {
    if (!sortOrder) return tradesToSort;

    return [...tradesToSort].sort((a, b) => {
      // Create comparable datetime strings
      const getDateTime = (trade: Trade) => {
        const dateStr = trade.timestamp || trade.day || "";
        const timeStr = trade.entryTime || "00:00";

        // Convert time to 24-hour format if needed
        const convertTo24Hour = (time: string): string => {
          if (time.includes("AM") || time.includes("PM")) {
            const [timeStr, period] = time.split(" ");
            let [hours, minutes] = timeStr
              .split(":")
              .map(Number);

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

  // Toggle sort order
  const toggleSort = () => {
    if (sortOrder === null) {
      setSortOrder("desc"); // First click: newest first
    } else if (sortOrder === "desc") {
      setSortOrder("asc"); // Second click: oldest first
    } else {
      setSortOrder(null); // Third click: reset to default
    }
  };

  // Get sort icon
  const getSortIcon = () => {
    if (sortOrder === null)
      return <ArrowUpDown className="size-3 ml-1" />;
    if (sortOrder === "asc")
      return <ArrowUp className="size-3 ml-1" />;
    return <ArrowDown className="size-3 ml-1" />;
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

  // Calculate time duration in minutes
  const calculateDuration = (
    entryTime?: string,
    exitTime?: string,
  ): number | null => {
    if (!entryTime || !exitTime) return null;

    try {
      // Convert 12-hour format to 24-hour format if needed
      const convertTo24Hour = (time: string): string => {
        if (time.includes("AM") || time.includes("PM")) {
          const [timeStr, period] = time.split(" ");
          let [hours, minutes] = timeStr.split(":").map(Number);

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

      const [entryHour, entryMin] = entry24
        .split(":")
        .map(Number);
      const [exitHour, exitMin] = exit24.split(":").map(Number);

      const entryMinutes = entryHour * 60 + entryMin;
      const exitMinutes = exitHour * 60 + exitMin;

      return exitMinutes - entryMinutes;
    } catch (error) {
      console.error("Error calculating duration:", error);
      return null;
    }
  };

  // Format duration for display
  const formatDuration = (minutes: number | null): string => {
    if (minutes === null) return "—";
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  // Calculate actual premium captured
  const calculatePremiumCaptured = (
    trade: Trade,
  ): number | null => {
    if (!trade.exitPremium) return null;

    // For BUY: Exit Premium - Entry Premium (positive when exit > entry)
    // For SELL: Entry Premium - Exit Premium (positive when entry > exit)
    return trade.action === "buy"
      ? trade.exitPremium - trade.entryPremium
      : trade.entryPremium - trade.exitPremium;
  };

  // Calculate moneyness
  const calculateMoneyness = (trade: Trade): string => {
    if (!trade.symbolPrice) return "N/A";

    const spotPrice = trade.symbolPrice;
    const strikePrice = trade.strikePrice;

    // Get strike interval for the symbol
    const strikeIntervals: { [key: string]: number } = {
      NIFTY: 50,
    };

    const interval = strikeIntervals[trade.symbol] || 50;
    const diff = strikePrice - spotPrice;
    const strikeCount = Math.abs(Math.round(diff / interval));

    // Check if ATM (within half interval)
    if (Math.abs(diff) < interval / 2) {
      return "ATM";
    }

    // For Call options
    if (trade.optionType === "call") {
      if (diff > 0) {
        return `${strikeCount} OTM`;
      } else {
        return `${strikeCount} ITM`;
      }
    } else {
      // For Put options
      if (diff < 0) {
        return `${strikeCount} OTM`;
      } else {
        return `${strikeCount} ITM`;
      }
    }
  };

  const getMoneynessColor = (moneyness: string) => {
    if (moneyness.includes("ITM"))
      return "text-emerald-600 bg-emerald-50 border-emerald-200";
    if (moneyness === "ATM")
      return "text-amber-600 bg-amber-50 border-amber-200";
    if (moneyness.includes("OTM"))
      return "text-red-600 bg-red-50 border-red-200";
    return "text-neutral-600 bg-neutral-50 border-neutral-200";
  };

  const totalPnL = filteredTrades.reduce(
    (sum, trade) => sum + (calculatePnL(trade) || 0),
    0,
  );
  const closedTrades = filteredTrades.filter(
    (t) => calculatePnL(t) !== undefined,
  ).length;
  const openTrades = filteredTrades.length - closedTrades;

  // Create a mapping from trade ID to trade number (chronological order)
  const tradeNumberMap = new Map<string, number>();
  const sortedByDate = [...trades].sort((a, b) => {
    const getDateTime = (trade: Trade) => {
      const dateStr = trade.timestamp || trade.day || "";
      const timeStr = trade.entryTime || "00:00";

      const convertTo24Hour = (time: string): string => {
        if (time.includes("AM") || time.includes("PM")) {
          const [timeStr, period] = time.split(" ");
          let [hours, minutes] = timeStr.split(":").map(Number);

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

  // Calculate pagination - slice trades BEFORE grouping for performance
  const startIndex = (currentPage - 1) * TRADES_PER_PAGE;
  const endIndex = startIndex + TRADES_PER_PAGE;
  const paginatedTrades = useMemo(
    () =>
      sortTradesByDateTime(filteredTrades).slice(startIndex, endIndex),
    [filteredTrades, sortOrder, currentPage],
  );


  // Group paginated trades by symbol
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

  // Sort symbols alphabetically
  const symbols = Object.keys(groupedTrades).sort();

  // Toggle symbol expansion
  const toggleSymbol = (symbol: string) => {
    setExpandedSymbols((prev) => ({
      ...prev,
      [symbol]: !prev[symbol],
    }));
  };

  // Toggle trade details expansion
  const toggleTradeDetails = (tradeId: string) => {
    setExpandedTrades((prev) => ({
      ...prev,
      [tradeId]: !prev[tradeId],
    }));
  };

  // Toggle all symbols
  const expandAll = () => {
    const allExpanded = Object.fromEntries(
      symbols.map((s) => [s, true]),
    );
    setExpandedSymbols(allExpanded);
  };

  const collapseAll = () => {
    setExpandedSymbols({});
    setExpandedTrades({});
  };

  // Helper function to get phase details
  const getPhaseDetails = (phaseId: string | undefined) => {
    if (!phaseId || !phases) return null;
    return phases.find((p) => p.id === phaseId);
  };

  // Clear all trades
  const handleClearAllTrades = async () => {
    if (isClearing) return;

    if (
      confirm(
        "This will permanently delete all trades from your journal. This action cannot be undone. Continue?",
      )
    ) {
      setIsClearing(true);
      try {
        // Bulk delete all trades in a single database operation
        await bulkDeleteAllTrades();

        alert("✅ All trades have been deleted.");
        await loadTrades();
      } catch (error) {
        console.error("Error clearing trades:", error);
        alert("❌ Error deleting trades. Please try again.");
      } finally {
        setIsClearing(false);
      }
    }
  };

  // Export to CSV - ONLY RAW INPUT FIELDS (No calculated values)
  const exportToCSV = () => {
    const headers = [
      // Trade identification
      "tradeId",
      "timestamp",
      "tradeNumber",
      // Trade context
      "entryDate",
      "entryTime",
      "exitDate",
      "exitTime",
      "assetClass",
      "symbol",
      "instrument",
      // Option details
      "optionType",
      "strikePrice",
      "expiryDate",
      "symbolPrice",
      // Trade entry
      "tradeBasedOn",
      "action",
      "quantity",
      "lotSize",
      "lotUnitSize",
      "entryPremium",
      "entryOrderType",
      // Trade exit
      "exitPremium",
      "exitOrderType",
      "exitReason",
      "earlyExit",
      // Planned trade
      "isPlanned",
      "planEntryPrice",
      "planExitPrice",
      "planStopLoss",
      "planLotSize",
      "planQuantity",
      "planAction",
      "planLotUnitSize",
      // Trade management
      "slModified",
      "modifiedSL",
      "slModificationReason",
      "isTrailingSL",
      // Psychology
      "entryEmotions",
      "entryEmotionNotes",
      "inTradeEmotions",
      "inTradeEmotionNotes",
      "exitEmotions",
      "exitEmotionNotes",
      "postExitEmotions",
      "postExitEmotionNotes",
      // Phase
      "phase",
      "allowedLotSize",
      // Other
      "setup",

      "symbolChart",
      "giftNiftyChart",
      "callChart",
      "putChart",
      "totalInvested",
      "notes",
    ];

    const rows = trades.map((trade) => {
      const phaseDetails = getPhaseDetails(trade.phase);

      return [
        // Trade identification
        trade.id,
        trade.timestamp,
        tradeNumberMap.get(trade.id) || "",
        // Trade context
        trade.timestamp?.split("T")[0] || "",
        trade.entryTime || "",
        trade.exitDate || "",
        trade.exitTime || "",
        trade.assetClass || "",
        trade.symbol,
        trade.instrument || "",
        // Option details
        trade.optionType || "",
        trade.strikePrice,
        trade.expiryDate,
        trade.symbolPrice || "",
        // Trade entry
        trade.tradeBasedOn || "",
        trade.action,
        trade.quantity,
        trade.lotSize || "",
        trade.lotUnitSize || "",
        trade.entryPremium,
        trade.entryOrderType || "",
        // Trade exit
        trade.exitPremium || "",
        trade.exitOrderType || "",
        trade.exitReason || "",
        trade.earlyExit ? "Yes" : "No",
        // Planned trade
        trade.isPlanned ? "Yes" : "No",
        trade.planEntryPrice || "",
        trade.planExitPrice || "",
        trade.planStopLoss || "",
        trade.planLotSize || "",
        trade.planQuantity || "",
        trade.planAction || "",
        trade.planLotUnitSize || "",
        // Trade management
        trade.slModified ? "Yes" : "No",
        trade.modifiedSL || "",
        trade.slModificationReason ||
          trade.modifiedSLReason ||
          "",
        trade.isTrailingSL ? "Yes" : "No",
        // Psychology
        trade.entryEmotions || "",
        trade.entryEmotionNotes || "",
        trade.inTradeEmotions || "",
        trade.inTradeEmotionNotes || "",
        trade.exitEmotions || "",
        trade.exitEmotionNotes || "",
        trade.postExitEmotions || "",
        trade.postExitEmotionNotes || "",
        // Phase
        trade.phase || "",
        trade.allowedLotSize || "",
        // Other
        trade.setup || "",

        trade.symbolChart || "",
        trade.giftNiftyChart || "",
        trade.callChart || "",
        trade.putChart || "",
        trade.totalInvested || "",
        trade.notes || "",
      ].map((val) => {
        // Escape quotes and wrap in quotes if contains comma or quotes
        const strVal = String(val);
        if (
          strVal.includes(",") ||
          strVal.includes('"') ||
          strVal.includes("\n")
        ) {
          return `"${strVal.replace(/"/g, '""')}"`;
        }
        return strVal;
      });
    });

    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.join(",")),
    ].join("\n");

    // Create and download file
    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `trade-history-${new Date().toISOString().split("T")[0]}.csv`,
    );
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Import from CSV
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

        // Parse headers
        const headers = lines[0]
          .split(",")
          .map((h) => h.trim().replace(/^"|"$/g, ""));

        // Validate required columns
        const errors: ValidationError[] = [];
        const warnings: ValidationError[] = [];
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

        // Parse rows
        const newTrades: Trade[] = [];
        const skippedTrades: string[] = [];
        let addedCount = 0;

        for (let i = 1; i < lines.length; i++) {
          const line = lines[i];
          if (!line.trim()) continue;

          // Parse CSV line (handle quoted values)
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

          // Create object from headers and values
          const row: any = {};
          headers.forEach((header, index) => {
            row[header] = values[index] || "";
          });

          // Check if trade already exists (skip duplicates)
          if (
            row.tradeId &&
            allTrades.some((t) => t.id === row.tradeId)
          ) {
            skippedTrades.push(row.tradeId);
            continue;
          }

          // Validate required fields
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
            continue; // Skip this row
          }

          // Helper to parse date from various formats
          const parseDate = (dateStr: string): string => {
            if (!dateStr)
              return new Date().toISOString().split("T")[0];

            // If already in ISO format (YYYY-MM-DD)
            if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
              return dateStr.split("T")[0];
            }

            // Parse "DD-MM-YYYY" format (e.g., "15-12-2025")
            if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(dateStr)) {
              const [day, month, year] = dateStr.split("-");
              return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
            }

            // Parse "23 Mar 2026" format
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

          // Helper to derive day from date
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

          // Smart timestamp handling
          let timestamp = row.timestamp?.trim();
          if (!timestamp || timestamp === "") {
            // Derive from entryDate + entryTime (match format from TradeJournal.tsx)
            const entryDate = parseDate(row.entryDate);
            const entryTime = row.entryTime?.trim() || "09:15";
            // Ensure time has seconds
            const timeWithSeconds =
              entryTime.includes(":") &&
              entryTime.split(":").length === 2
                ? `${entryTime}:00`
                : entryTime;
            timestamp = new Date(
              `${entryDate}T${timeWithSeconds}`,
            ).toISOString();
          }

          // Derive day from timestamp if not provided
          const day =
            row.day?.trim() || getDayFromDate(timestamp);

          // Convert "Yes"/"No" to boolean
          const parseBoolean = (val: string) =>
            val?.trim().toLowerCase() === "yes";

          // Parse number or return undefined
          const parseNumber = (val: string) => {
            const parsed = parseFloat(val);
            return isNaN(parsed) ? undefined : parsed;
          };

          // Build trade object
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
            expiryDate: parseDate(row.expiryDate), // Parse and normalize expiry date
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
              : "", // Parse and normalize exit date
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
          addedCount++;
        }

        // Create preview data
        const preview = newTrades.slice(0, 5).map((t) => ({
          Symbol: t.symbol,
          Strike: t.strikePrice,
          Type: t.optionType,
          Action: t.action,
          Entry: t.entryPremium,
          Exit: t.exitPremium || "-",
          Date: new Date(t.timestamp).toLocaleDateString(),
        }));

        // Show validation dialog
        const result: CSVValidationResult = {
          isValid: errors.length === 0,
          errors,
          warnings,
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

    // Reset file input so same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Confirm trade import after validation
  const confirmTradeImport = async () => {
    if (pendingTrades.length === 0 || isImporting) return;

    setIsImporting(true);
    try {
      // Bulk insert all trades in a single database operation
      const importedCount = await bulkAddTrades(pendingTrades);

      setShowTradeValidation(false);
      setPendingTrades([]);

      alert(
        `✅ Successfully imported ${importedCount} trades!`,
      );

      // Reload trades to show newly imported data
      await loadTrades();
    } catch (error) {
      console.error("Error during bulk import:", error);
      alert("❌ Error importing trades. Please try again.");
    } finally {
      setIsImporting(false);
    }
  };

  // TradeRow Component - Displays individual trade details
  const TradeRow = ({ trade }: { trade: Trade }) => {
    const isExpanded = expandedTrades[trade.id];
    const moneyness = calculateMoneyness(trade);
    const duration = calculateDuration(
      trade.entryTime,
      trade.exitTime,
    );
    const premiumCaptured = calculatePremiumCaptured(trade);
    const phaseDetails = getPhaseDetails(trade.phase);

    const handleEdit = () => {
      // Navigate to journal page with trade ID for editing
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
        } catch (error) {
          console.error("Error deleting trade:", error);
          alert("Failed to delete trade. Please try again.");
        }
      }
    };

        const pnl = calculatePnL(trade);

    return (
      <div
        className={`border-b last:border-b-0 ${
          isDark ? "border-zinc-800" : "border-neutral-100"
        }`}
      >
        {/* Main row with horizontal scroll */}
        <div
          className={`min-w-[1620px] grid grid-cols-[50px_100px_80px_140px_80px_85px_85px_105px_80px_70px_60px_80px_80px_65px_95px_115px_75px_100px] gap-2 py-3 px-4 items-center transition-colors ${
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

          {/* Asset Class, Instrument, Phase Type */}
          <div
            className={`text-xs ${
              isDark ? "text-zinc-300" : "text-neutral-600"
            }`}
          >
            {trade.assetClass || "—"}
          </div>
          <div
            className={`text-xs ${
              isDark ? "text-zinc-300" : "text-neutral-600"
            }`}
          >
            {trade.instrument || "—"}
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

          {/* Action buttons */}
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => toggleTradeDetails(trade.id)}
              className="h-7 px-2"
            >
              <Eye className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleEdit}
              className="h-7 px-2"
            >
              <Edit2 className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDelete}
              className="h-7 px-2 text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        </div>


        {/* Expanded details */}
        {isExpanded && (
          <div
            className={`px-4 py-5 border-t space-y-4 ${
              isDark
                ? "bg-zinc-900 border-zinc-800"
                : "bg-neutral-50 border-neutral-100"
            }`}
          >
            {/* Basic Trade Details */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <span
                  className={`text-xs font-medium ${
                    isDark
                      ? "text-zinc-400"
                      : "text-neutral-500"
                  }`}
                >
                  Symbol Price:
                </span>
                <p
                  className={`text-sm font-medium ${
                    isDark
                      ? "text-zinc-100"
                      : "text-neutral-900"
                  }`}
                >
                  {trade.symbolPrice
                    ? `₹${trade.symbolPrice}`
                    : "—"}
                </p>
              </div>
              <div>
                <span
                  className={`text-xs font-medium ${
                    isDark
                      ? "text-zinc-400"
                      : "text-neutral-500"
                  }`}
                >
                  Expiry Date:
                </span>
                <p
                  className={`text-sm font-medium ${
                    isDark
                      ? "text-zinc-100"
                      : "text-neutral-900"
                  }`}
                >
                  {trade.expiryDate || "—"}
                </p>
              </div>
              <div>
                <span
                  className={`text-xs font-medium ${
                    isDark
                      ? "text-zinc-400"
                      : "text-neutral-500"
                  }`}
                >
                  Exit Date:
                </span>
                <p
                  className={`text-sm font-medium ${
                    isDark
                      ? "text-zinc-100"
                      : "text-neutral-900"
                  }`}
                >
                  {trade.exitDate || "—"}
                </p>
              </div>
              <div>
                <span
                  className={`text-xs font-medium ${
                    isDark
                      ? "text-zinc-400"
                      : "text-neutral-500"
                  }`}
                >
                  Exit Time:
                </span>
                <p
                  className={`text-sm font-medium ${
                    isDark
                      ? "text-zinc-100"
                      : "text-neutral-900"
                  }`}
                >
                  {trade.exitTime || "—"}
                </p>
              </div>
            </div>

            {/* Order Types & Execution */}
            <div className="grid grid-cols-4 gap-4">
              <div>
                <span
                  className={`text-xs font-medium ${
                    isDark
                      ? "text-zinc-400"
                      : "text-neutral-500"
                  }`}
                >
                  Entry Order Type:
                </span>
                <p
                  className={`text-sm font-medium capitalize ${
                    isDark
                      ? "text-zinc-100"
                      : "text-neutral-900"
                  }`}
                >
                  {trade.entryOrderType || "—"}
                </p>
              </div>
              <div>
                <span
                  className={`text-xs font-medium ${
                    isDark
                      ? "text-zinc-400"
                      : "text-neutral-500"
                  }`}
                >
                  Exit Order Type:
                </span>
                <p
                  className={`text-sm font-medium capitalize ${
                    isDark
                      ? "text-zinc-100"
                      : "text-neutral-900"
                  }`}
                >
                  {trade.exitOrderType || "—"}
                </p>
              </div>
              <div>
                <span
                  className={`text-xs font-medium ${
                    isDark
                      ? "text-zinc-400"
                      : "text-neutral-500"
                  }`}
                >
                  Quantity:
                </span>
                <p
                  className={`text-sm font-medium ${
                    isDark
                      ? "text-zinc-100"
                      : "text-neutral-900"
                  }`}
                >
                  {trade.quantity || "—"}
                </p>
              </div>
              <div>
                <span
                  className={`text-xs font-medium ${
                    isDark
                      ? "text-zinc-400"
                      : "text-neutral-500"
                  }`}
                >
                  Lot Unit Size:
                </span>
                <p
                  className={`text-sm font-medium ${
                    isDark
                      ? "text-zinc-100"
                      : "text-neutral-900"
                  }`}
                >
                  {trade.lotUnitSize || "—"}
                </p>
              </div>
            </div>

            {/* Setup & Exit Details */}
{(trade.setup ||
  trade.tradeBasedOn ||
  trade.exitReason ||
  trade.earlyExit) && (
 <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {trade.setup && (
                  <div>
                    <span
                      className={`text-xs font-medium ${
                        isDark
                          ? "text-zinc-400"
                          : "text-neutral-500"
                      }`}
                    >
                      Setup:
                    </span>
                    <p
                      className={`text-sm font-medium ${
                        isDark
                          ? "text-zinc-100"
                          : "text-neutral-900"
                      }`}
                    >
                      {trade.setup}
                    </p>
                  </div>
                )}
   {trade.tradeBasedOn && (
  <div>
    <span
      className={`text-xs font-medium ${
        isDark
          ? "text-zinc-400"
          : "text-neutral-500"
      }`}
    >
      Trade Based On:
    </span>
    <p
      className={`text-sm font-medium ${
        isDark
          ? "text-zinc-100"
          : "text-neutral-900"
      }`}
    >
     {trade.tradeBasedOn
  ?.replace(/_/g, " ")
  .replace(/\b\w/g, (c) => c.toUpperCase())}
    </p>
  </div>
)}
                {trade.exitReason && (
                  <div>
                    <span
                      className={`text-xs font-medium ${
                        isDark
                          ? "text-zinc-400"
                          : "text-neutral-500"
                      }`}
                      
                    >
                      Exit Reason:
                    </span>
                    <p
                      className={`text-sm font-medium ${
                        isDark
                          ? "text-zinc-100"
                          : "text-neutral-900"
                      }`}
                    >
                      {trade.exitReason}
                    </p>
                  </div>
                )}
                {trade.earlyExit && (
                  <div>
                    <span
                      className={`text-xs font-medium ${
                        isDark
                          ? "text-zinc-400"
                          : "text-neutral-500"
                      }`}
                    >
                      Early Exit:
                    </span>
                    <Badge
                      variant="outline"
                      className="bg-amber-50 border-amber-200 text-amber-700"
                    >
                      Yes
                    </Badge>
                  </div>
                )}
              </div>
            )}

            {/* SL Modification Details */}
            {(trade.slModified ||
              trade.modifiedSL ||
              trade.isTrailingSL) && (
              <div className={`border-t pt-4 ${isDark ? "border-zinc-800" : "border-neutral-200"}`}>
                <h4   className={`text-sm font-semibold mb-3 ${     isDark       ? "text-zinc-200"       : "text-neutral-700"   }`} >
                  Stop Loss Management
                </h4>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <span
                      className={`text-xs font-medium ${
                        isDark
                          ? "text-zinc-400"
                          : "text-neutral-500"
                      }`}
                    >
                      SL Modified:
                    </span>
                    <p   className={`text-sm ${     isDark       ? "text-zinc-100"       : "text-neutral-900"   }`} >
                      {trade.slModified ? "Yes" : "No"}
                    </p>
                  </div>
                  {trade.modifiedSL && (
                    <div>
                      <span
                        className={`text-xs font-medium ${
                          isDark
                            ? "text-zinc-400"
                            : "text-neutral-500"
                        }`}
                      >
                        Modified SL Value:
                      </span>
                      <p   className={`text-sm ${     isDark       ? "text-zinc-100"       : "text-neutral-900"   }`} >
                        {trade.modifiedSL}
                      </p>
                    </div>
                  )}
                  <div>
                    <span
                      className={`text-xs font-medium ${
                        isDark
                          ? "text-zinc-400"
                          : "text-neutral-500"
                      }`}
                    >
                      Trailing SL:
                    </span>
                    <p   className={`text-sm ${     isDark       ? "text-zinc-100"       : "text-neutral-900"   }`} >
                      {trade.isTrailingSL ? "Yes" : "No"}
                    </p>
                  </div>
                </div>
                {(trade.slModificationReason ||
                  trade.modifiedSLReason) && (
                  <div className="mt-3">
                    <span
                      className={`text-xs font-medium ${
                        isDark
                          ? "text-zinc-400"
                          : "text-neutral-500"
                      }`}
                    >
                      SL Modification Reason:
                    </span>
                    <p
  className={`text-sm mt-1 ${
    isDark
      ? "text-zinc-300"
      : "text-neutral-700"
  }`}
>
                      {trade.slModificationReason ||
                        trade.modifiedSLReason}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Planned Trade Details */}
            {trade.isPlanned && (
              <div className={`border-t pt-4 ${isDark ? "border-zinc-800" : "border-neutral-200"}`}>
                <h4   className={`text-sm font-semibold mb-3 ${     isDark       ? "text-zinc-200"       : "text-neutral-700"   }`} >
                  📋 Planned Trade Details
                </h4>
                <div className="grid grid-cols-4 gap-4">
                  <div>
                    <span
                      className={`text-xs font-medium ${
                        isDark
                          ? "text-zinc-400"
                          : "text-neutral-500"
                      }`}
                    >
                      Planned Entry:
                    </span>
                    <p   className={`text-sm ${     isDark       ? "text-zinc-100"       : "text-neutral-900"   }`} >
                      {trade.planEntryPrice
                        ? `₹${trade.planEntryPrice}`
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <span
                      className={`text-xs font-medium ${
                        isDark
                          ? "text-zinc-400"
                          : "text-neutral-500"
                      }`}
                    >
                      Planned Exit:
                    </span>
                    <p   className={`text-sm ${     isDark       ? "text-zinc-100"       : "text-neutral-900"   }`} >
                      {trade.planExitPrice
                        ? `₹${trade.planExitPrice}`
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <span
                      className={`text-xs font-medium ${
                        isDark
                          ? "text-zinc-400"
                          : "text-neutral-500"
                      }`}
                    >
                      Planned SL:
                    </span>
                    <p   className={`text-sm ${     isDark       ? "text-zinc-100"       : "text-neutral-900"   }`} >
                      {trade.planStopLoss
                        ? `₹${trade.planStopLoss}`
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <span
                      className={`text-xs font-medium ${
                        isDark
                          ? "text-zinc-400"
                          : "text-neutral-500"
                      }`}
                    >
                      Planned Lot Size:
                    </span>
                    <p   className={`text-sm ${     isDark       ? "text-zinc-100"       : "text-neutral-900"   }`} >
                      {trade.planLotSize || "—"}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Emotions Section */}
            {(trade.entryEmotions ||
              trade.inTradeEmotions ||
              trade.exitEmotions ||
              trade.postExitEmotions) && (
              <div className={`border-t pt-4 ${isDark ? "border-zinc-800" : "border-neutral-200"}`}>
                <h4   className={`text-sm font-semibold mb-3 ${     isDark       ? "text-zinc-200"       : "text-neutral-700"   }`} >
                  😊 Emotional Journey
                </h4>
                <div className="space-y-3">
                  {trade.entryEmotions && (
                    <div className={`rounded-lg p-3 border ${isDark ? "bg-blue-950/30 border-blue-900/50" : "bg-blue-50 border-blue-100"}`}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs font-semibold ${isDark ? "text-blue-300" : "text-blue-900"}`}>
                          Entry Emotions:
                        </span>
                        <span className={`text-sm ${isDark ? "text-blue-200" : "text-blue-700"}`}>
                          {trade.entryEmotions}
                        </span>
                      </div>
                      {trade.entryEmotionNotes && (
                        <p className={`text-xs mt-1 ${isDark ? "text-blue-400" : "text-blue-600"}`}>
                          {trade.entryEmotionNotes}
                        </p>
                      )}
                    </div>
                  )}
                  {trade.inTradeEmotions && (
                    <div className={`rounded-lg p-3 border ${isDark ? "bg-amber-950/30 border-amber-900/50" : "bg-amber-50 border-amber-100"}`}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs font-semibold ${isDark ? "text-amber-300" : "text-amber-900"}`}>
                          In-Trade Emotions:
                        </span>
                        <span className={`text-sm ${isDark ? "text-amber-200" : "text-amber-700"}`}>
                          {trade.inTradeEmotions}
                        </span>
                      </div>
                      {trade.inTradeEmotionNotes && (
                        <p className={`text-xs mt-1 ${isDark ? "text-amber-400" : "text-amber-600"}`}>
                          {trade.inTradeEmotionNotes}
                        </p>
                      )}
                    </div>
                  )}
                  {trade.exitEmotions && (
                    <div className={`rounded-lg p-3 border ${isDark ? "bg-purple-950/30 border-purple-900/50" : "bg-purple-50 border-purple-100"}`}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs font-semibold ${isDark ? "text-purple-300" : "text-purple-900"}`}>
                          Exit Emotions:
                        </span>
                        <span className={`text-sm ${isDark ? "text-purple-200" : "text-purple-700"}`}>
                          {trade.exitEmotions}
                        </span>
                      </div>
                      {trade.exitEmotionNotes && (
                        <p className={`text-xs mt-1 ${isDark ? "text-purple-400" : "text-purple-600"}`}>
                          {trade.exitEmotionNotes}
                        </p>
                      )}
                    </div>
                  )}
                  {trade.postExitEmotions && (
                    <div className={`rounded-lg p-3 border ${isDark ? "bg-emerald-950/30 border-emerald-900/50" : "bg-emerald-50 border-emerald-100"}`}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs font-semibold ${isDark ? "text-emerald-300" : "text-emerald-900"}`}>
                          Post-Exit Emotions:
                        </span>
                        <span className={`text-sm ${isDark ? "text-emerald-200" : "text-emerald-700"}`}>
                          {trade.postExitEmotions}
                        </span>
                      </div>
                      {trade.postExitEmotionNotes && (
                        <p className={`text-xs mt-1 ${isDark ? "text-emerald-400" : "text-emerald-600"}`}>
                          {trade.postExitEmotionNotes}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {trade.notes && (
              <div className={`border-t pt-4 ${isDark ? "border-zinc-800" : "border-neutral-200"}`}>
                <span className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
                  Notes:
                </span>
                <p className={`text-sm mt-1 ${isDark ? "text-zinc-300" : "text-neutral-700"}`}>
                  {trade.notes}
                </p>
              </div>
            )}

            {/* Chart Images */}
            {(trade.symbolChart ||
              trade.giftNiftyChart ||
              trade.callChart ||
              trade.putChart) && (
              <div className={`border-t pt-4 ${isDark ? "border-zinc-800" : "border-neutral-200"}`}>
                <span className={`text-xs font-medium mb-2 block ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>
                  Chart Attachments:
                </span>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {(() => {
                    const imgs: { url: string; label: string }[] = [
                      trade.symbolChart    ? { url: trade.symbolChart,    label: "Symbol Chart" }    : null,
                      trade.giftNiftyChart ? { url: trade.giftNiftyChart, label: "Gift Nifty Chart" } : null,
                      trade.callChart      ? { url: trade.callChart,      label: "Call Chart" }      : null,
                      trade.putChart       ? { url: trade.putChart,       label: "Put Chart" }       : null,
                    ].filter(Boolean) as { url: string; label: string }[];
                    return imgs.map((img, idx) => (
                      <div key={img.label}>
                        <p className={`text-xs mb-1 ${isDark ? "text-zinc-400" : "text-neutral-500"}`}>{img.label}</p>
                        <img
                          src={img.url}
                          alt={img.label}
                          className={`w-full h-32 object-cover rounded border cursor-zoom-in hover:opacity-80 transition-opacity ${isDark ? "border-zinc-700" : "border-neutral-200"}`}
                          onClick={() => setLightbox({ images: imgs, index: idx })}
                        />
                      </div>
                    ));
                  })()}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className={`min-h-screen ${
        isDark
          ? "bg-[#0A0A0A] text-zinc-100"
          : "bg-zinc-50 text-neutral-900"
      }`}
    >
      {/* Header */}
      <div className={`max-w-[1500px] mx-auto px-4 py-8 ${isDark ? "bg-[#0A0A0A]" : "bg-neutral-50"}`}>
        <div className="mb-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1
                className={`text-3xl font-bold tracking-tight ${
                  isDark ? "text-zinc-100" : "text-neutral-900"
                }`}
              >
                Trade History
              </h1>
              <p
                className={`text-sm mt-1 ${
                  isDark ? "text-zinc-400" : "text-neutral-500"
                }`}
              >
                View and manage your trading journal
              </p>
            </div>

            <Link to="/journal">
              <Button
                className={`px-4 py-2 rounded-xl font-medium transition-colors ${
                  isDark
                    ? "bg-zinc-100 text-black hover:bg-white"
                    : "bg-black text-white hover:bg-neutral-800"
                }`}
              >
                Add New Trade
              </Button>
            </Link>
          </div>
        </div>

        {/* Summary Stats */}
        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
          <div
            className={`rounded-2xl p-5 border shadow-sm ${
              isDark
                ? "bg-zinc-900 border-zinc-800"
                : "bg-white border-neutral-200"
            }`}
          >
            <div
              className={`text-xs font-medium mb-2 ${
                isDark ? "text-zinc-400" : "text-neutral-600"
              }`}
            >
              Total Trades
            </div>

            <div
              className={`text-3xl font-bold ${
                isDark ? "text-zinc-100" : "text-neutral-900"
              }`}
            >
              {trades.length}
            </div>
          </div>

          <div
            className={`rounded-2xl p-5 border shadow-sm ${
              isDark
                ? "bg-zinc-900 border-zinc-800"
                : "bg-white border-neutral-200"
            }`}
          >
            <div
              className={`text-xs font-medium mb-2 ${
                isDark ? "text-zinc-400" : "text-neutral-600"
              }`}
            >
              Closed Trades
            </div>

            <div
              className={`text-3xl font-bold ${
                isDark ? "text-zinc-100" : "text-neutral-900"
              }`}
            >
              {closedTrades}
            </div>
          </div>

          <div
            className={`rounded-2xl p-5 border shadow-sm ${
              isDark
                ? "bg-zinc-900 border-zinc-800"
                : "bg-white border-neutral-200"
            }`}
          >
            <div
              className={`text-xs font-medium mb-2 ${
                isDark ? "text-zinc-400" : "text-neutral-600"
              }`}
            >
              Open Trades
            </div>

            <div
              className={`text-3xl font-bold ${
                isDark ? "text-zinc-100" : "text-neutral-900"
              }`}
            >
              {openTrades}
            </div>
          </div>

          <div
            className={`rounded-2xl p-5 border shadow-sm ${
              isDark
                ? "bg-zinc-900 border-zinc-800"
                : "bg-white border-neutral-200"
            }`}
          >
            <div
              className={`text-xs font-medium mb-2 ${
                isDark ? "text-zinc-400" : "text-neutral-600"
              }`}
            >
              Total P&L
            </div>

            <div
              className={`text-3xl font-bold ${
                totalPnL >= 0
                  ? "text-green-600"
                  : "text-red-600"
              }`}
            >
              {formatCurrency(totalPnL)}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={exportToCSV}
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
          <Button
            variant="outline"
            size="sm"
            onClick={handleClearAllTrades}
            disabled={isClearing}
            className="text-red-600 hover:text-red-700 hover:bg-red-50 ml-auto"
          >
            <Trash2 className="size-4 mr-2" />
            {isClearing ? "Deleting..." : "Clear All Trades"}
          </Button>
        </div>

        {/* Filter & Navigation Bar */}
        <div
          className={`mt-5 p-4 rounded-2xl border flex flex-wrap items-center gap-3 ${
            isDark
              ? "bg-zinc-900 border-zinc-800"
              : "bg-white border-neutral-200"
          }`}
        >
          {/* Search Input */}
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

          {/* Date Quick Presets */}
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

          {/* Setup Dropdown */}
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

          {/* Status Dropdown */}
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

          {/* Option Type Dropdown */}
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

          {/* Phase Dropdown */}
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

          {/* Reset Button */}
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="h-8 px-2.5 text-xs text-red-500 hover:text-red-600"
            >
              <RotateCcw className="size-3.5 mr-1" />
              Reset ({filteredTrades.length}/{trades.length})
            </Button>
          )}
        </div>
      </div>

      {/* Trades List */}
      {filteredTrades.length === 0 ? (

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
            const sortedTrades =
              sortTradesByDateTime(symbolTrades);

            return (
              <div
                key={symbol}
                className={`rounded-2xl overflow-hidden border shadow-sm ${
                  isDark
                    ? "bg-zinc-900 border-zinc-800"
                    : "bg-white border-neutral-200"
                }`}
              >
                {/* Symbol Header */}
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

                {/* Table with both horizontal and vertical scroll */}
                {expandedSymbols[symbol] && (
                  <div
                    className={`max-h-[600px] overflow-auto scrollbar-thin ${
                      isDark
                        ? "scrollbar-thumb-zinc-800 scrollbar-track-zinc-950"
                        : "scrollbar-thumb-neutral-400 scrollbar-track-neutral-100"
                    }`}
                    style={{ scrollbarWidth: "thin" }}
                  >
                    <div className="min-w-[1620px]">
                      {/* Column headers */}
                      <div
                        className={`sticky top-0 z-10 grid grid-cols-[50px_100px_80px_140px_80px_85px_85px_105px_80px_70px_60px_80px_80px_65px_95px_115px_75px_100px] gap-2 py-3 px-4 border-b ${
                          isDark
                            ? "bg-zinc-950 border-zinc-800"
                            : "bg-neutral-50 border-neutral-200"
                        }`}
                      >
                        <div
                          className={`text-xs font-medium ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          No
                        </div>
                        <button
                          onClick={toggleSort}
                          className={`text-xs font-medium flex items-center transition-colors cursor-pointer ${
                            isDark
                              ? "text-zinc-400 hover:text-zinc-100"
                              : "text-neutral-600 hover:text-neutral-900"
                          }`}
                        >
                          Date {getSortIcon()}
                        </button>
                        <div
                          className={`text-xs font-medium ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          Entry Time
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          Setup
                        </div>

                        <div
                          className={`text-xs font-medium ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          Asset Class
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          Instrument
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          Phase Type
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          Strike
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          Moneyness
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          Action
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          # Lots
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          Entry ₹
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          Exit ₹
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          Duration
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          Premium
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          P&L
                        </div>
                        <div
                          className={`text-xs font-medium ${isDark ? "text-zinc-400" : "text-neutral-600"}`}
                        >
                          Status
                        </div>
                        <div
                          className={`text-xs font-medium ${
                            isDark
                              ? "text-zinc-400"
                              : "text-neutral-600"
                          }`}
                        >
                          Actions
                        </div>
                      </div>

                      {/* Trade rows */}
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

      {/* Pagination Controls */}
      {filteredTrades.length > TRADES_PER_PAGE && (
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
            {Math.min(endIndex, filteredTrades.length)} of{" "}
            {filteredTrades.length} trades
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

      {/* Lightbox */}
      {lightbox && (
        <div className="fixed inset-0 bg-black/90 z-50 flex flex-col items-center justify-center" onClick={() => setLightbox(null)}>
          {/* Toolbar */}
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

          {/* Image area */}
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

          {/* Prev / Next */}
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

          {/* Bottom label */}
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

      {/* Trade CSV Validation Dialog */}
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