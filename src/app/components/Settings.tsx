import { useState, useEffect } from "react";
import {
  Brain,
  Database,
  Plus,
  Trash2,
  AlertTriangle,
  Download,
  Upload,
  Edit2,
  Layers,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Checkbox } from "./ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { useSettings } from "../hooks/useSettings";
import { useTradingPhases, TradingPhase, generatePhaseId } from "../hooks/useTradingPhases";
import { useTheme } from "../hooks/useTheme";
import { TradingPhasesForm } from "./settings/TradingPhasesForm";
import { Card, CardContent } from "./ui/card";
import { Badge } from "./ui/badge";
import { PsychologySettings } from "./settings/PsychologySettings";
import { CSVValidationDialog, ValidationError, CSVValidationResult } from "./CSVValidationDialog";

// Utility function for Indian number formatting
const formatIndianNumber = (value: number): string => {
  const numStr = Math.floor(value).toString();
  let result = '';
  let count = 0;
  
  // Process from right to left
  for (let i = numStr.length - 1; i >= 0; i--) {
    if (count === 3 || (count > 3 && (count - 3) % 2 === 0)) {
      result = ',' + result;
    }
    result = numStr[i] + result;
    count++;
  }
  
  return result;
};

type SettingsCategory =
  | 'trading-phases'
  | 'psychology-settings'
  | 'data-backup';

export function Settings() {
  const { theme } = useTheme();
  const { settings, updateDataBackup, resetAllData } = useSettings();
  const { phases, isLoading: isPhasesLoading, loadPhases, addPhase, updatePhase, deletePhase, bulkAddPhases } = useTradingPhases();
  
  // Debug: Log settings to see what we have
  console.log('Settings in Settings component:', settings);
  console.log('Trading phases:', phases);
  console.log('Phases Loading:', isPhasesLoading);

  const [activeCategory, setActiveCategory] = useState<SettingsCategory>('trading-phases');
  const [saved, setSaved] = useState(false);
  const [showPhaseForm, setShowPhaseForm] = useState(false);
  const [editingPhase, setEditingPhase] = useState<TradingPhase | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showPhaseValidation, setShowPhaseValidation] = useState(false);
  const [phaseValidationResult, setPhaseValidationResult] = useState<CSVValidationResult | null>(null);
  const [pendingPhases, setPendingPhases] = useState<TradingPhase[]>([]);
  const [isImportingPhases, setIsImportingPhases] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);

  const [newPsychTag, setNewPsychTag] = useState('');
  const [newPsychCategory, setNewPsychCategory] = useState<'emotional' | 'energy' | 'entry' | 'inTrade' | 'exit' | 'postExit'>('entry');

  // State for inline tag addition in each emotion box
  const [showEntryInput, setShowEntryInput] = useState(false);
  const [showInTradeInput, setShowInTradeInput] = useState(false);
  const [showExitInput, setShowExitInput] = useState(false);
  const [showPostExitInput, setShowPostExitInput] = useState(false);
  const [entryTagInput, setEntryTagInput] = useState('');
  const [inTradeTagInput, setInTradeTagInput] = useState('');
  const [exitTagInput, setExitTagInput] = useState('');
  const [postExitTagInput, setPostExitTagInput] = useState('');

  // Load trading phases on mount
  useEffect(() => {
    loadPhases();
  }, []);

  const showSaved = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleAddPsychTag = () => {
    if (newPsychTag.trim()) {
      addPsychologyTag({
        id: Date.now().toString(),
        name: newPsychTag.trim(),
        category: newPsychCategory
      });
      setNewPsychTag('');
      showSaved();
    }
  };

  const handleExportCSV = () => {
    // Mock export functionality
    alert('Export to CSV functionality would be implemented here');
  };

  const handleExportExcel = () => {
    // Mock export functionality
    alert('Export to Excel functionality would be implemented here');
  };

  const handleImport = () => {
    // Mock import functionality
    alert('Import trades functionality would be implemented here');
  };

  const handleResetData = () => {
    if (showResetConfirm) {
      resetAllData();
      setShowResetConfirm(false);
      alert('All data has been reset to defaults');
    } else {
      setShowResetConfirm(true);
      setTimeout(() => setShowResetConfirm(false), 5000);
    }
  };

  // CSV Export for Trading Phases (ID is auto-generated on import)
  const handleExportPhasesCSV = () => {
    const headers = [
      'Asset Class',
      'Symbol',
      'Instrument',
      'Phase Type',
      'Phase Number',
      'Starting Capital',
      'Ending Capital',
      'Max Lot Size',
      'Per Lot Loss (Points)',
      'Per Trade Loss (₹)',
      'Max Daily Loss (₹)',
      'Start Date',
      'End Date'
    ];

    const rows = phases.map((phase) => [
      phase.assetClass,
      phase.symbol,
      phase.instrument,
      phase.phaseType,
      phase.phaseNumber,
      phase.startingCapital,
      phase.endingCapital || '',
      phase.maxLotSize,
      phase.perTradeLossPoints,
      phase.perTradeLossRupees,
      phase.maxDailyLoss,
      phase.startDate || '',
      phase.endDate || ''
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => {
        // Escape cells that contain commas or quotes
        const cellStr = String(cell);
        if (cellStr.includes(',') || cellStr.includes('"') || cellStr.includes('\n')) {
          return `"${cellStr.replace(/"/g, '""')}"`;
        }
        return cellStr;
      }).join(','))
    ].join('\n');

    // Create download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `trading-phases-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // CSV Import for Trading Phases with Validation
  const handleImportPhasesCSV = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Helper function to convert DD-MM-YYYY or DD/MM/YYYY to YYYY-MM-DD
    const convertDateFormat = (dateStr: string): string | undefined => {
      if (!dateStr || !dateStr.trim()) return undefined;

      const trimmed = dateStr.trim();

      // Check if already in YYYY-MM-DD format
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        return trimmed;
      }

      // Check if in DD-MM-YYYY or DD/MM/YYYY format
      const ddmmyyyyMatch = trimmed.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
      if (ddmmyyyyMatch) {
        const [, day, month, year] = ddmmyyyyMatch;
        return `${year}-${month}-${day}`;
      }

      return undefined;
    };

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const lines = text.split('\n').filter(line => line.trim());

        if (lines.length < 2) {
          alert('CSV file is empty or invalid');
          return;
        }

        const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
        const expectedHeaders = [
          'Asset Class', 'Symbol', 'Instrument', 'Phase Type', 'Phase Number',
          'Starting Capital', 'Ending Capital', 'Max Lot Size',
          'Per Lot Loss (Points)', 'Per Trade Loss (₹)', 'Max Daily Loss (₹)',
          'Start Date', 'End Date'
        ];

        // Validate headers
        const errors: ValidationError[] = [];
        const warnings: ValidationError[] = [];
        const importedPhases: TradingPhase[] = [];
        const preview: any[] = [];

        // Check for missing required columns (allowing for flexible header matching)
        const requiredFields = ['Asset Class', 'Symbol', 'Instrument', 'Phase Type', 'Starting Capital'];
        const missingRequired = requiredFields.filter(field =>
          !headers.some(h => h.toLowerCase().includes(field.toLowerCase()))
        );

        if (missingRequired.length > 0) {
          errors.push({
            row: 1,
            field: 'Headers',
            message: `Missing required columns: ${missingRequired.join(', ')}`,
            severity: 'error'
          });
        }

        // Parse data rows
        const dataLines = lines.slice(1);
        let validRowCount = 0;

        dataLines.forEach((line, index) => {
          const rowNumber = index + 2;

          try {
            // Parse CSV line (handle quoted values)
            const values: string[] = [];
            let currentValue = '';
            let insideQuotes = false;

            for (let i = 0; i < line.length; i++) {
              const char = line[i];

              if (char === '"') {
                insideQuotes = !insideQuotes;
              } else if (char === ',' && !insideQuotes) {
                values.push(currentValue.trim());
                currentValue = '';
              } else {
                currentValue += char;
              }
            }
            values.push(currentValue.trim());

            // Validate row has enough columns
            if (values.length < 13) {
              errors.push({
                row: rowNumber,
                field: 'Row',
                message: `Insufficient columns (expected 13, got ${values.length})`,
                severity: 'error'
              });
              return;
            }

            // Validate required fields
            const rowErrors: ValidationError[] = [];

            if (!values[0]) {
              rowErrors.push({ row: rowNumber, field: 'Asset Class', message: 'Required field is empty', severity: 'error' });
            }
            if (!values[1]) {
              rowErrors.push({ row: rowNumber, field: 'Symbol', message: 'Required field is empty', severity: 'error' });
            }
            if (!values[2]) {
              rowErrors.push({ row: rowNumber, field: 'Instrument', message: 'Required field is empty', severity: 'error' });
            }
            if (!values[3]) {
              rowErrors.push({ row: rowNumber, field: 'Phase Type', message: 'Required field is empty', severity: 'error' });
            }

            // Validate numeric fields
            const phaseNumber = parseInt(values[4]);
            if (values[4] && isNaN(phaseNumber)) {
              rowErrors.push({ row: rowNumber, field: 'Phase Number', message: 'Must be a valid number', severity: 'error' });
            }

            const startingCapital = parseFloat(values[5]);
            if (!values[5] || isNaN(startingCapital)) {
              rowErrors.push({ row: rowNumber, field: 'Starting Capital', message: 'Must be a valid number', severity: 'error' });
            }

            const maxLotSize = parseInt(values[7]);
            if (values[7] && isNaN(maxLotSize)) {
              rowErrors.push({ row: rowNumber, field: 'Max Lot Size', message: 'Must be a valid number', severity: 'error' });
            }

            const perTradeLossPoints = parseFloat(values[8]);
            if (values[8] && isNaN(perTradeLossPoints)) {
              rowErrors.push({ row: rowNumber, field: 'Per Lot Loss (Points)', message: 'Must be a valid number', severity: 'error' });
            }

            const perTradeLossRupees = parseFloat(values[9]);
            if (values[9] && isNaN(perTradeLossRupees)) {
              rowErrors.push({ row: rowNumber, field: 'Per Trade Loss', message: 'Must be a valid number', severity: 'error' });
            }

            const maxDailyLoss = parseFloat(values[10]);
            if (values[10] && isNaN(maxDailyLoss)) {
              rowErrors.push({ row: rowNumber, field: 'Max Daily Loss', message: 'Must be a valid number', severity: 'error' });
            }

            // Validate dates
            if (values[11] && !convertDateFormat(values[11])) {
              warnings.push({ row: rowNumber, field: 'Start Date', message: 'Invalid date format (use YYYY-MM-DD or DD-MM-YYYY)', severity: 'warning' });
            }
            if (values[12] && !convertDateFormat(values[12])) {
              warnings.push({ row: rowNumber, field: 'End Date', message: 'Invalid date format (use YYYY-MM-DD or DD-MM-YYYY)', severity: 'warning' });
            }

            if (rowErrors.length > 0) {
              errors.push(...rowErrors);
            } else {
              // Create phase object if no errors
              const phaseData: Partial<TradingPhase> = {
                assetClass: values[0],
                symbol: values[1],
                instrument: values[2],
                phaseType: values[3],
                phaseNumber: phaseNumber || 1,
                startingCapital: startingCapital || 0,
                endingCapital: values[6] ? parseFloat(values[6]) : undefined,
                maxLotSize: maxLotSize || 1,
                perTradeLossPoints: perTradeLossPoints || 0,
                perTradeLossRupees: perTradeLossRupees || 0,
                maxDailyLoss: maxDailyLoss || 0,
                startDate: convertDateFormat(values[11]),
                endDate: convertDateFormat(values[12])
              };

              const generatedId = generatePhaseId(phaseData);
              const phase: TradingPhase = {
                ...phaseData,
                id: generatedId
              } as TradingPhase;

              importedPhases.push(phase);
              validRowCount++;

              // Add to preview
              if (preview.length < 5) {
                preview.push({
                  'Asset Class': values[0],
                  'Symbol': values[1],
                  'Instrument': values[2],
                  'Phase Type': values[3],
                  'Phase #': phaseNumber,
                  'Start Capital': `₹${startingCapital.toLocaleString('en-IN')}`
                });
              }
            }
          } catch (err) {
            errors.push({
              row: rowNumber,
              field: 'Row',
              message: `Parse error: ${err instanceof Error ? err.message : 'Unknown error'}`,
              severity: 'error'
            });
          }
        });

        // Show validation dialog
        const result: CSVValidationResult = {
          isValid: errors.length === 0,
          errors,
          warnings,
          validRowCount,
          totalRowCount: dataLines.length,
          preview
        };

        setPhaseValidationResult(result);
        setPendingPhases(importedPhases);
        setShowPhaseValidation(true);

      } catch (err) {
        console.error('Import error:', err);
        alert('Error reading CSV file. Please check the file format.');
      }
    };

    reader.readAsText(file);
    event.target.value = '';
  };

  // Confirm phase import after validation
  const confirmPhaseImport = async () => {
    if (pendingPhases.length === 0 || isImportingPhases) return;

    setIsImportingPhases(true);
    try {
      const importedCount = await bulkAddPhases(pendingPhases);
      alert(`✅ Successfully imported ${importedCount} trading phase(s)!`);
      setShowPhaseValidation(false);
      setPendingPhases([]);
    } catch (error) {
      console.error('Error importing phases:', error);
      alert('❌ Failed to import phases. Please try again.');
    } finally {
      setIsImportingPhases(false);
    }
  };

  const isDark = theme === 'dark';

  const getIconColor = (categoryId: string) => {
    switch (categoryId) {
      case 'trading-phases':
        return 'text-blue-500';
      case 'psychology-settings':
        return 'text-rose-500';
      case 'data-backup':
        return 'text-zinc-500';
      default:
        return 'text-zinc-500';
    }
  };

  // NOTE: User Profile section temporarily hidden during paper-trading phase
  // Backend infrastructure (user_profiles table, RLS, auth) remains intact
  // User identity still renders in sidebar via AuthContext → user_profiles
  const categories = [
    { id: 'trading-phases', label: 'Trading Phases', icon: Layers },
    { id: 'psychology-settings', label: 'Psychology Settings', icon: Brain },
    { id: 'data-backup', label: 'Data & Backup', icon: Database },
  ];

  return (
    <div className={`min-h-screen ${isDark ? 'bg-black' : 'bg-neutral-50'}`}>
      {/* Header */}
      <div className="max-w-[1500px] mx-auto px-4 py-8">
        <div className="mb-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className={`text-3xl font-bold tracking-tight ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                Settings
              </h1>
              <p className={`text-sm mt-1 ${isDark ? 'text-zinc-400' : 'text-neutral-500'}`}>
                Configure your trading journal preferences
              </p>
            </div>
            <div className="flex items-center gap-2">
              {saved && (
                <span className="text-sm text-emerald-600 font-medium">Saved ✓</span>
              )}
            </div>
          </div>
        </div>

      {/* Main Layout */}
      <div className="flex gap-8">
        {/* Left Sidebar */}
        <aside
          className={`flex-shrink-0 transition-all duration-300 ${sidebarCollapsed ? 'w-16' : 'w-72'}`}
          onMouseEnter={() => setSidebarCollapsed(false)}
          onMouseLeave={() => setSidebarCollapsed(true)}
        >
          <nav className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} border rounded-2xl shadow-sm overflow-hidden sticky top-6 relative`}>
            {/* Toggle Button */}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className={`absolute top-4 ${sidebarCollapsed ? 'right-4' : 'right-4'} z-10 ${isDark ? 'text-zinc-500 hover:text-zinc-300' : 'text-neutral-400 hover:text-neutral-600'} transition-colors`}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
            </button>

            {categories.map((category) => {
              const Icon = category.icon;
              const isActive = activeCategory === category.id;
              const iconColor = getIconColor(category.id);
              return (
                <button
                  key={category.id}
                  onClick={() => setActiveCategory(category.id as SettingsCategory)}
                  className={`w-full flex items-center gap-3 ${sidebarCollapsed ? 'px-4 py-4 justify-center' : 'px-6 py-4'} text-sm font-medium transition-all ${
                    isActive
                      ? isDark
                        ? 'bg-zinc-800/80 text-zinc-100'
                        : 'bg-neutral-100 text-neutral-900'
                      : isDark
                        ? 'text-zinc-400 hover:bg-zinc-800/40 hover:text-zinc-300'
                        : 'text-neutral-600 hover:bg-neutral-50'
                  }`}
                  title={sidebarCollapsed ? category.label : ''}
                >
                  <Icon className={`${sidebarCollapsed ? 'size-5' : 'size-5'} flex-shrink-0 ${iconColor}`} />
                  {!sidebarCollapsed && <span className="whitespace-nowrap">{category.label}</span>}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 max-w-5xl">
          {/* Trading Phases */}
          {activeCategory === 'trading-phases' && (
            <div className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} border rounded-2xl shadow-sm p-7 space-y-6`}>
              <div className="flex items-center justify-between pb-6 border-b ${isDark ? 'border-zinc-800' : 'border-neutral-200'}">
                <div className="flex items-center gap-3">
                  <Layers className={`size-6 ${isDark ? 'text-zinc-400' : 'text-neutral-400'}`} />
                  <h2 className={`text-xl font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                    Trading Phases
                  </h2>
                </div>
                {!showPhaseForm && (
                  <div className="flex gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleExportPhasesCSV}
                      disabled={phases.length === 0}
                      className="rounded-xl"
                    >
                      <Download className="size-4 mr-2" />
                      Export CSV
                    </Button>
                    <label className="cursor-pointer">
                      <div className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all h-9 px-4 border ${isDark ? 'bg-zinc-900 border-zinc-700 hover:bg-zinc-800 text-zinc-100' : 'bg-white border-neutral-300 hover:bg-neutral-50 text-neutral-900'}`}>
                        <Upload className="size-4" />
                        Import CSV
                      </div>
                      <input
                        type="file"
                        accept=".csv"
                        onChange={handleImportPhasesCSV}
                        className="hidden"
                      />
                    </label>
                    <Button
                      onClick={() => {
                        setShowPhaseForm(true);
                        setEditingPhase(null);
                      }}
                      className={`rounded-xl ${isDark ? 'bg-zinc-100 text-black hover:bg-white' : 'bg-black text-white hover:bg-neutral-800'}`}
                    >
                      <Plus className="size-4 mr-2" />
                      Add New Phase
                    </Button>
                  </div>
                )}
              </div>

              <p className={`text-sm ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                Define and manage trading phases to track progression, capital evolution, and risk rules.
              </p>

              {/* Phase Form */}
              {showPhaseForm && (
                <TradingPhasesForm
                  phase={editingPhase}
                  onSave={(phase) => {
                    if (editingPhase) {
                      updatePhase(editingPhase.id, phase);
                    } else {
                      addPhase(phase);
                    }
                    setShowPhaseForm(false);
                    setEditingPhase(null);
                  }}
                  onCancel={() => {
                    setShowPhaseForm(false);
                    setEditingPhase(null);
                  }}
                  isDark={isDark}
                />
              )}

              {/* Phases List */}
              {isPhasesLoading ? (
                <div className={`text-center py-8 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                  Loading trading phases...
                </div>
              ) : phases && phases.length > 0 ? (
                <div className="space-y-4">
                  {phases.map((phase) => (
                    <Card key={phase.id} className={`rounded-2xl border shadow-sm ${isDark ? 'bg-zinc-900/50 border-zinc-800' : 'bg-white border-neutral-200'}`}>
                      <CardContent className="p-6">
                        <div className="flex items-start justify-between">
                          <div className="flex-1 grid grid-cols-5 gap-4">
                            {/* Asset Class → Symbol → Instrument */}
                            <div>
                              <div className="text-xs text-neutral-500 mb-1">Trading Context</div>
                              <div className={`text-sm font-mono ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                                {phase.assetClass} → {phase.symbol} → {phase.instrument}
                              </div>
                              <div className="mt-2 space-y-1">
                                <Badge variant={phase.phaseType === 'Live' ? 'default' : 'secondary'}>
                                  {phase.phaseType}
                                </Badge>
                                <div className={`text-xs font-mono ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>
                                  ID: {phase.id}
                                </div>
                              </div>
                            </div>

                            {/* Phase Number */}
                            <div>
                              <div className="text-xs text-neutral-500 mb-1">Phase</div>
                              <div className={`text-2xl font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                                {phase.phaseNumber}
                              </div>
                            </div>

                            {/* Capital */}
                            <div>
                              <div className="text-xs text-neutral-500 mb-1">Capital</div>
                              <div className={`text-sm ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                                Start: ₹{formatIndianNumber(phase.startingCapital)}
                              </div>
                              {phase.endingCapital && (
                                <div className={`text-sm ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                                  End: ₹{formatIndianNumber(phase.endingCapital)}
                                </div>
                              )}
                            </div>

                            {/* Risk Parameters */}
                            <div>
                              <div className="text-xs text-neutral-500 mb-1">Risk Parameters</div>
                              <div className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                                Max Lot: <strong>{phase.maxLotSize}</strong>
                              </div>
                              <div className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                                Per Trade: <strong>{phase.perTradeLossPoints} pts / ₹{formatIndianNumber(phase.perTradeLossRupees)}</strong>
                              </div>
                              <div className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                                Daily Max: <strong>₹{formatIndianNumber(phase.maxDailyLoss)}</strong>
                              </div>
                            </div>

                            {/* Dates */}
                            <div>
                              <div className="text-xs text-neutral-500 mb-1">Duration</div>
                              {phase.startDate && (
                                <div className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                                  From: {new Date(phase.startDate).toLocaleDateString()}
                                </div>
                              )}
                              {phase.endDate && (
                                <div className={`text-xs ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
                                  To: {new Date(phase.endDate).toLocaleDateString()}
                                </div>
                              )}
                              {!phase.startDate && !phase.endDate && (
                                <div className={`text-xs italic ${isDark ? 'text-zinc-500' : 'text-neutral-400'}`}>
                                  No dates set
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex gap-2 ml-4">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setEditingPhase(phase);
                                setShowPhaseForm(true);
                              }}
                              className="rounded-xl"
                            >
                              <Edit2 className="size-3.5 mr-1.5" />
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                if (confirm('Are you sure you want to delete this phase?')) {
                                  deletePhase(phase.id);
                                }
                              }}
                              className="rounded-xl"
                            >
                              <Trash2 className="size-3.5 text-red-600" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                !showPhaseForm && (
                  <div className={`${isDark ? 'bg-zinc-900/30 border-zinc-800' : 'bg-neutral-50 border-neutral-200'} border rounded-2xl p-12 text-center`}>
                    <Layers className={`size-16 mx-auto mb-4 ${isDark ? 'text-zinc-700' : 'text-neutral-300'}`} />
                    <p className={`text-sm ${isDark ? 'text-zinc-400' : 'text-neutral-600'} mb-4`}>
                      No trading phases defined yet. Add your first phase to get started.
                    </p>
                    <Button
                      onClick={() => {
                        setShowPhaseForm(true);
                        setEditingPhase(null);
                      }}
                      className={`rounded-xl ${isDark ? 'bg-zinc-100 text-black hover:bg-white' : 'bg-black text-white hover:bg-neutral-800'}`}
                    >
                      <Plus className="size-4 mr-2" />
                      Add First Phase
                    </Button>
                  </div>
                )
              )}

              <div className={`${isDark ? 'bg-blue-900/10 border-blue-800/30' : 'bg-blue-50 border-blue-200'} border rounded-2xl p-5 mt-6`}>
                <p className={`text-sm ${isDark ? 'text-blue-200' : 'text-blue-900'}`}>
                  <strong>Integration:</strong> Phases feed into the "Trading Phase" dropdown in your trade entry form, automatically populating allowed lot size and risk limits.
                </p>
              </div>
            </div>
          )}

          {/* Psychology Settings */}
          {activeCategory === 'psychology-settings' && (
            <div className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} border rounded-2xl shadow-sm p-7`}>
              <PsychologySettings isDark={isDark} />
            </div>
          )}

          {/* Data & Backup */}
          {activeCategory === 'data-backup' && (
            <div className={`${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'} border rounded-2xl shadow-sm p-7 space-y-8`}>
              <div className="flex items-center gap-3 pb-6 border-b ${isDark ? 'border-zinc-800' : 'border-neutral-200'}">
                <Database className={`size-6 ${isDark ? 'text-zinc-400' : 'text-neutral-400'}`} />
                <h2 className={`text-xl font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
                  Data & Backup
                </h2>
              </div>

              <div>
                <h3 className={`font-semibold mb-4 text-base ${isDark ? 'text-zinc-200' : 'text-neutral-800'}`}>Export Data</h3>
                <div className="flex gap-3">
                  <Button onClick={handleExportCSV} variant="outline" className="gap-2 rounded-xl">
                    <Download className="size-4" />
                    Export to CSV
                  </Button>
                  <Button onClick={handleExportExcel} variant="outline" className="gap-2 rounded-xl">
                    <Download className="size-4" />
                    Export to Excel
                  </Button>
                </div>
              </div>

              <div>
                <h3 className={`font-semibold mb-4 text-base ${isDark ? 'text-zinc-200' : 'text-neutral-800'}`}>Import Data</h3>
                <Button onClick={handleImport} variant="outline" className="gap-2 rounded-xl">
                  <Upload className="size-4" />
                  Import Trades
                </Button>
                <p className={`text-xs ${isDark ? 'text-zinc-500' : 'text-neutral-500'} mt-3`}>
                  Import trades from CSV or Excel file
                </p>
              </div>

              <div className={`space-y-4 pt-6 border-t ${isDark ? 'border-zinc-800' : 'border-neutral-200'}`}>
                <div className="flex items-center space-x-3">
                  <Checkbox
                    id="autoBackup"
                    checked={settings.autoBackup}
                    onCheckedChange={(checked) => {
                      updateDataBackup({ autoBackup: !!checked });
                      showSaved();
                    }}
                  />
                  <Label htmlFor="autoBackup" className={`font-normal cursor-pointer text-sm ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                    Auto Backup (saves data locally every hour)
                  </Label>
                </div>

                <div className="flex items-center space-x-3">
                  <Checkbox
                    id="cloudSync"
                    checked={settings.cloudSync}
                    onCheckedChange={(checked) => {
                      updateDataBackup({ cloudSync: !!checked });
                      showSaved();
                    }}
                  />
                  <Label htmlFor="cloudSync" className={`font-normal cursor-pointer text-sm ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                    Cloud Sync (requires account connection)
                  </Label>
                </div>
              </div>

              <div className={`${isDark ? 'bg-red-900/10 border-red-800/30' : 'bg-red-50 border-red-200'} border rounded-2xl p-6 mt-8`}>
                <div className="flex items-start gap-4">
                  <AlertTriangle className="size-6 text-red-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <h3 className={`font-semibold mb-2 text-base ${isDark ? 'text-red-200' : 'text-red-900'}`}>Danger Zone</h3>
                    <p className={`text-sm mb-4 ${isDark ? 'text-red-300' : 'text-red-800'}`}>
                      This will permanently delete all your trades, settings, and data. This action cannot be undone.
                    </p>
                    <Button
                      onClick={handleResetData}
                      variant="destructive"
                      size="sm"
                      className="gap-2 rounded-xl"
                    >
                      {showResetConfirm ? 'Click Again to Confirm' : 'Reset All Data'}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

        </main>
      </div>
      </div>

      {/* Phase CSV Validation Dialog */}
      {phaseValidationResult && (
        <CSVValidationDialog
          isOpen={showPhaseValidation}
          onClose={() => setShowPhaseValidation(false)}
          onConfirm={confirmPhaseImport}
          result={phaseValidationResult}
          title="Trading Phases Import Validation"
          isDark={isDark}
          isLoading={isImportingPhases}
        />
      )}
    </div>
  );
}