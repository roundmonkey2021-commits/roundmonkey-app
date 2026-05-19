import { useState, useEffect, useMemo, useRef } from 'react';
import { useTheme } from '../hooks/useTheme';
import { useTrades } from '../hooks/useTrades';
import { useTradingPhases } from '../hooks/useTradingPhases';
import { useAuth } from '../contexts/AuthContext';
import { useSetupData, normalizeSetupName } from './setup-overview/useSetupData';
import { SetupLeaderboard } from './setup-overview/SetupLeaderboard';
import { SetupTrendCharts } from './setup-overview/SetupTrendCharts';
import { TopSetupCards } from './setup-overview/TopSetupCards';
import { SetupPsychologyMatrix } from './setup-overview/SetupPsychologyMatrix';
import { SetupDisciplineAudit } from './setup-overview/SetupDisciplineAudit';
import { SetupNotesIntelligence } from './setup-overview/SetupNotesIntelligence';
import { SetupDrilldownDrawer } from './setup-overview/SetupDrilldownDrawer';
import { PhaseFilter } from './performance-metrics/PhaseFilter';
import { getUniquePhases } from '../utils/phaseUtils';
import { Button } from './ui/button';
import { ChevronDown, Search, Check } from 'lucide-react';

export function SetupOverview() {
  const { theme } = useTheme();
  const { user, loading, isReady } = useAuth();
  const { trades, loadTrades } = useTrades();
  const { phases, loadPhases } = useTradingPhases();

  // Load data when authenticated
  useEffect(() => {
    if (!loading && user && isReady) {
      loadTrades();
      loadPhases();
    }
  }, [user, loading, isReady]);

  const isDark = theme === 'dark';

  // Filter states
  const [selectedPhases, setSelectedPhases] = useState<string[]>([]);
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [direction, setDirection] = useState<'all' | 'long' | 'short'>('all');
  const [plannedOnly, setPlannedOnly] = useState(false);
  const [selectedSetups, setSelectedSetups] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSetupDropdown, setShowSetupDropdown] = useState(false);
  const [selectedSetupDrilldown, setSelectedSetupDrilldown] = useState<string | null>(null);

  const setupDropdownRef = useRef<HTMLDivElement>(null);

  // Get available phases from trades
  const availablePhases = useMemo(() => getUniquePhases(trades), [trades]);

  // Initialize selected phases
  useEffect(() => {
    if (availablePhases.length > 0 && selectedPhases.length === 0) {
      setSelectedPhases(availablePhases);
    }
  }, [availablePhases, selectedPhases.length]);

  // Close setup dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (setupDropdownRef.current && !setupDropdownRef.current.contains(event.target as Node)) {
        setShowSetupDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Get all unique setups
  const allSetups = useMemo(() => {
    const setupSet = new Set<string>();
    trades.forEach(t => {
      const setup = normalizeSetupName(t.setup);
      setupSet.add(setup);
    });
    return Array.from(setupSet).sort();
  }, [trades]);

  // Initialize selected setups
  useEffect(() => {
    if (allSetups.length > 0 && selectedSetups.length === 0) {
      setSelectedSetups(allSetups);
    }
  }, [allSetups, selectedSetups.length]);

  // Apply filters
  const filteredTrades = useMemo(() => {
    return trades.filter(trade => {
      // Phase filter
      if (selectedPhases.length > 0 && trade.phase) {
        if (!selectedPhases.includes(trade.phase)) return false;
      }

      // Direction filter
      if (direction !== 'all') {
        if (direction === 'long' && trade.action !== 'buy') return false;
        if (direction === 'short' && trade.action !== 'sell') return false;
      }

      // Planned only filter
      if (plannedOnly && !trade.isPlanned) return false;

      // Setup filter
      const setup = normalizeSetupName(trade.setup);
      if (selectedSetups.length > 0 && !selectedSetups.includes(setup)) return false;

      // Search filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const setup = normalizeSetupName(trade.setup).toLowerCase();
        if (!setup.includes(query)) return false;
      }

      return true;
    });
  }, [trades, selectedPhases, direction, plannedOnly, selectedSetups, searchQuery]);

  const { setupMetrics } = useSetupData(filteredTrades);

  // Format currency
  const formatIndianCurrency = (num: number): string => {
    const absNum = Math.abs(num);
    const rounded = Math.round(absNum);
    const intPart = rounded.toString();
    const len = intPart.length;

    let result = '';
    if (len <= 3) {
      result = intPart;
    } else {
      result = intPart.slice(-3);
      let remaining = intPart.slice(0, -3);

      while (remaining.length > 0) {
        if (remaining.length <= 2) {
          result = remaining + ',' + result;
          break;
        } else {
          result = remaining.slice(-2) + ',' + result;
          remaining = remaining.slice(0, -2);
        }
      }
    }

    return (num < 0 ? '-' : '') + result;
  };

  const toggleSetup = (setup: string) => {
    setSelectedSetups(prev =>
      prev.includes(setup) ? prev.filter(s => s !== setup) : [...prev, setup]
    );
  };

  return (
    <div className={`min-h-screen ${isDark ? 'bg-black' : 'bg-neutral-50'}`}>
      <div className="container mx-auto p-6 space-y-6 max-w-7xl">
        {/* Header */}
        <div>
          <h1 className={`text-3xl font-bold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
            Setup Overview
          </h1>
          <p className={`text-sm ${isDark ? 'text-zinc-400' : 'text-neutral-600'} mt-1`}>
            Analyze which setups generate real edge, where execution breaks down, and which setups deserve more capital
          </p>
        </div>

        {/* Filter Bar */}
        <div className={`p-4 rounded-xl border ${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-neutral-200'}`}>
          <div className="flex flex-wrap gap-3 items-center">
            {/* Phase Filter */}
            {availablePhases.length > 0 && (
              <PhaseFilter
                phases={availablePhases}
                selectedPhases={selectedPhases}
                onSelectionChange={setSelectedPhases}
                isDark={isDark}
              />
            )}

            {/* Granularity */}
            <div className="flex gap-1">
              {(['daily', 'weekly', 'monthly'] as const).map(g => (
                <Button
                  key={g}
                  variant={granularity === g ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setGranularity(g)}
                  className="text-xs capitalize"
                >
                  {g}
                </Button>
              ))}
            </div>

            {/* Direction */}
            <div className="flex gap-1">
              {(['all', 'long', 'short'] as const).map(d => (
                <Button
                  key={d}
                  variant={direction === d ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setDirection(d)}
                  className="text-xs capitalize"
                >
                  {d}
                </Button>
              ))}
            </div>

            {/* Planned Only */}
            <Button
              variant={plannedOnly ? 'default' : 'outline'}
              size="sm"
              onClick={() => setPlannedOnly(!plannedOnly)}
              className="text-xs"
            >
              Planned Only
            </Button>

            {/* Setup Selector */}
            <div className="relative" ref={setupDropdownRef}>
              <button
                onClick={() => setShowSetupDropdown(!showSetupDropdown)}
                className={`h-9 px-4 rounded-xl text-xs font-medium border transition-colors flex items-center gap-2 ${
                  isDark
                    ? 'bg-zinc-900 text-zinc-200 border-zinc-700 hover:bg-zinc-800'
                    : 'bg-white text-neutral-900 border-neutral-300 hover:bg-neutral-50'
                }`}
              >
                <span>Setups</span>
                {selectedSetups.length > 0 && selectedSetups.length < allSetups.length && (
                  <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                    isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-600'
                  }`}>
                    {selectedSetups.length}
                  </span>
                )}
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showSetupDropdown ? 'rotate-180' : ''}`} />
              </button>

              {showSetupDropdown && (
                <div
                  className={`absolute top-full left-0 mt-2 w-80 rounded-lg border shadow-lg z-50 ${
                    isDark
                      ? 'bg-zinc-900 border-zinc-700'
                      : 'bg-white border-neutral-300'
                  }`}
                >
                  {/* Header with Select/Deselect All */}
                  <div className={`px-3 py-2 border-b ${isDark ? 'border-zinc-700' : 'border-neutral-200'}`}>
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-medium ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
                        Filter by Setup
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setSelectedSetups(allSetups)}
                          className={`text-[10px] px-2 py-1 rounded transition-colors ${
                            isDark
                              ? 'text-blue-400 hover:bg-zinc-800'
                              : 'text-blue-600 hover:bg-neutral-100'
                          }`}
                        >
                          Select All
                        </button>
                        <button
                          onClick={() => setSelectedSetups([])}
                          className={`text-[10px] px-2 py-1 rounded transition-colors ${
                            isDark
                              ? 'text-zinc-400 hover:bg-zinc-800'
                              : 'text-neutral-600 hover:bg-neutral-100'
                          }`}
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Setup List */}
                  <div className="max-h-64 overflow-y-auto p-2">
                    {allSetups.length === 0 ? (
                      <div className={`px-3 py-6 text-center text-xs ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>
                        No setups found
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {allSetups.map(setup => {
                          const isSelected = selectedSetups.includes(setup);

                          return (
                            <label
                              key={setup}
                              className={`flex items-center gap-3 px-3 py-2 rounded cursor-pointer transition-colors ${
                                isDark
                                  ? 'hover:bg-zinc-800'
                                  : 'hover:bg-neutral-100'
                              }`}
                            >
                              <div className="relative flex items-center justify-center">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleSetup(setup)}
                                  className="sr-only"
                                />
                                <div
                                  className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                                    isSelected
                                      ? isDark
                                        ? 'bg-blue-500 border-blue-500'
                                        : 'bg-blue-600 border-blue-600'
                                      : isDark
                                      ? 'border-zinc-600'
                                      : 'border-neutral-400'
                                  }`}
                                >
                                  {isSelected && <Check className="w-3 h-3 text-white" />}
                                </div>
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className={`text-xs font-medium truncate ${
                                  isDark ? 'text-zinc-200' : 'text-neutral-900'
                                }`}>
                                  {setup}
                                </p>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Search */}
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${isDark ? 'text-zinc-500' : 'text-neutral-400'}`} />
                <input
                  type="text"
                  placeholder="Search setups..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={`w-full pl-9 pr-3 py-1.5 text-sm rounded-md border ${
                    isDark
                      ? 'bg-zinc-800 border-zinc-700 text-zinc-100 placeholder-zinc-500'
                      : 'bg-white border-neutral-300 text-neutral-900 placeholder-neutral-400'
                  } focus:outline-none focus:ring-2 focus:ring-blue-500`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 1: Setup Leaderboard */}
        <SetupLeaderboard
          metrics={setupMetrics}
          isDark={isDark}
          formatIndianCurrency={formatIndianCurrency}
          onSetupClick={setSelectedSetupDrilldown}
        />

        {/* Section 2: Setup Trend Charts */}
        <SetupTrendCharts
          trades={filteredTrades}
          isDark={isDark}
          granularity={granularity}
        />

        {/* Section 3: Top Setup Cards */}
        <TopSetupCards
          metrics={setupMetrics}
          isDark={isDark}
          formatIndianCurrency={formatIndianCurrency}
        />

        {/* Section 4: Setup Psychology Matrix */}
        <SetupPsychologyMatrix
          trades={filteredTrades}
          isDark={isDark}
          formatIndianCurrency={formatIndianCurrency}
        />

        {/* Section 5: Setup Discipline Audit */}
        <SetupDisciplineAudit
          trades={filteredTrades}
          isDark={isDark}
        />

        {/* Section 6: Setup Notes Intelligence */}
        <SetupNotesIntelligence
          trades={filteredTrades}
          isDark={isDark}
        />
      </div>

      {/* Drilldown Drawer */}
      {selectedSetupDrilldown && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/50 z-40"
            onClick={() => setSelectedSetupDrilldown(null)}
          />

          {/* Drawer */}
          <SetupDrilldownDrawer
            setup={selectedSetupDrilldown}
            trades={filteredTrades}
            isDark={isDark}
            formatIndianCurrency={formatIndianCurrency}
            onClose={() => setSelectedSetupDrilldown(null)}
          />
        </>
      )}
    </div>
  );
}
