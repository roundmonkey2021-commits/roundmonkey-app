import { create } from 'zustand';
import { toast } from 'sonner';
import { supabase } from '../lib/supabase';

interface UserSettings {
  // Timeframe
  timeframeMinutes: number;

  // Data & Backup
  autoBackup: boolean;
  cloudSync: boolean;

  // Trading Phases Metadata (phases stored in trading_phases table via useTradingPhases hook)
  customSymbols: string[];
  customAssetClasses: string[];
  customInstruments: string[];
  customPhaseTypes: string[];
}

interface SettingsStore {
  settings: UserSettings;
  isLoading: boolean;
  accessToken: string | null;
  setAccessToken: (token: string | null) => void;
  loadSettings: () => Promise<void>;
  saveSettings: () => Promise<void>;
  updateTimeframe: (minutes: number) => void;
  updateDataBackup: (updates: Partial<UserSettings>) => void;
  resetAllData: () => void;
  addCustomSymbol: (symbol: string) => void;
  addCustomAssetClass: (assetClass: string) => void;
  addCustomInstrument: (instrument: string) => void;
  addCustomPhaseType: (phaseType: string) => void;
}

const defaultSettings: UserSettings = {
  timeframeMinutes: 5,
  autoBackup: false,
  cloudSync: false,
  customSymbols: [],
  customAssetClasses: [],
  customInstruments: [],
  customPhaseTypes: [],
};

export const useSettings = create<SettingsStore>()((set, get) => ({
  settings: defaultSettings,
  isLoading: false,
  accessToken: null,

  setAccessToken: (token: string | null) => {
    set({ accessToken: token });
  },

  loadSettings: async () => {
    set({ isLoading: true });
    console.log('Loading settings from Supabase...');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const key = `user:${user.id}:settings`;
      const { data, error } = await supabase
        .from('kv_store_40b8c081')
        .select('value')
        .eq('key', key)
        .maybeSingle();

      if (error) throw error;

      if (data?.value) {
        const mergedSettings = {
          ...defaultSettings,
          ...data.value,
        };
        set({ settings: mergedSettings });
      } else {
        set({ settings: defaultSettings });
      }
    } catch (error) {
      console.error('Error loading settings:', error);
      set({ settings: defaultSettings });
    } finally {
      set({ isLoading: false });
    }
  },

  saveSettings: async () => {
    const { settings } = get();
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const key = `user:${user.id}:settings`;
      const { error } = await supabase
        .from('kv_store_40b8c081')
        .upsert({ key, value: settings });

      if (error) throw error;

      toast.success('Settings saved successfully');
    } catch (error) {
      console.error('Error saving settings:', error);
      toast.error('Failed to save settings');
    }
  },
  
  updateTimeframe: (minutes: number) => {
    set((state) => ({
      settings: { ...state.settings, timeframeMinutes: minutes }
    }));
    get().saveSettings();
  },

  updateDataBackup: (updates: Partial<UserSettings>) => {
    set((state) => ({
      settings: { ...state.settings, ...updates }
    }));
    get().saveSettings();
  },

  resetAllData: () => {
    set({ settings: defaultSettings });
    get().saveSettings();
  },

  addCustomSymbol: (symbol: string) => {
    set((state) => ({
      settings: {
        ...state.settings,
        customSymbols: [...state.settings.customSymbols, symbol]
      }
    }));
    get().saveSettings();
  },

  addCustomAssetClass: (assetClass: string) => {
    set((state) => ({
      settings: {
        ...state.settings,
        customAssetClasses: [...state.settings.customAssetClasses, assetClass]
      }
    }));
    get().saveSettings();
  },

  addCustomInstrument: (instrument: string) => {
    set((state) => ({
      settings: {
        ...state.settings,
        customInstruments: [...state.settings.customInstruments, instrument]
      }
    }));
    get().saveSettings();
  },

  addCustomPhaseType: (phaseType: string) => {
    set((state) => ({
      settings: {
        ...state.settings,
        customPhaseTypes: [...state.settings.customPhaseTypes, phaseType]
      }
    }));
    get().saveSettings();
  },
}));