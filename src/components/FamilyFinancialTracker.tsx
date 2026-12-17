'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createEmptyUserSnapshot,
  INITIAL_ACTUAL_EXPENSE_CATEGORIES,
  INITIAL_ASSET_CATEGORIES,
  INITIAL_DEBT_CATEGORIES,
  INITIAL_INCOME_CATEGORIES,
  INITIAL_USD_TO_THB_RATE,
} from '@/data/familyInitialData';
import {
  ActualExpenseItem,
  AssetCategory,
  AssetCategoryType,
  AssetItem,
  ConcreteMemberId,
  DebtCategory,
  DebtItem,
  ExpenseProjectionsMap,
  FamilyFinancialSnapshot,
  FamilyMember,
  GoogleSheetsMode,
  IncomeItem,
  MemberExpenseProjectionRate,
  MemberId,
  ModuleTab,
  SimpleCategory,
  ToastMessage,
} from '@/types/finance';
import {
  calculateAgeFromBirthDate,
  calculateMemberProjection,
  formatDateTimeTH,
  formatTHB,
  getAssetThbValue,
  getMemberAge,
} from '@/utils/calculations';
import AssetsTab from '@/components/AssetsTab';
import LiabilitiesTab from '@/components/LiabilitiesTab';
import IncomeTab from '@/components/IncomeTab';
import ExpensesProjectionTab from '@/components/ExpensesProjectionTab';
import AssetModal from '@/components/modals/AssetModal';
import DebtModal from '@/components/modals/DebtModal';
import IncomeModal from '@/components/modals/IncomeModal';
import ActualExpenseModal from '@/components/modals/ActualExpenseModal';
import AgeSettingsModal from '@/components/modals/AgeSettingsModal';
import MemberManagerModal from '@/components/modals/MemberManagerModal';
import CategoryManagerModal from '@/components/modals/CategoryManagerModal';
import GoogleSheetsSyncModal, { SyncStatus } from '@/components/modals/GoogleSheetsSyncModal';

const getUserStorageKey = (username: string) =>
  `family_financial_tracker_snapshot_v2_${username.trim().toLowerCase()}`;

const MODULE_TABS: { id: ModuleTab; label: string; icon: string }[] = [
  { id: 'assets', label: '1. สินทรัพย์ (Assets)', icon: 'fa-chart-pie' },
  { id: 'liabilities', label: '2. หนี้สิน (Liabilities)', icon: 'fa-file-invoice-dollar' },
  { id: 'income', label: '3. รายได้ต่อปี (Income)', icon: 'fa-hand-holding-dollar' },
  { id: 'expenses', label: '4. ค่าใช้จ่าย & ประมาณการ', icon: 'fa-calculator' },
];

export default function FamilyFinancialTracker() {
  // Core Financial State (hydrated strictly per logged-in user)
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [assetCategories, setAssetCategories] = useState<AssetCategory[]>(INITIAL_ASSET_CATEGORIES);
  const [debtCategories, setDebtCategories] = useState<DebtCategory[]>(INITIAL_DEBT_CATEGORIES);
  const [incomeCategories, setIncomeCategories] = useState<SimpleCategory[]>(INITIAL_INCOME_CATEGORIES);
  const [actualExpenseCategories, setActualExpenseCategories] = useState<SimpleCategory[]>(
    INITIAL_ACTUAL_EXPENSE_CATEGORIES
  );

  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [debts, setDebts] = useState<DebtItem[]>([]);
  const [incomes, setIncomes] = useState<IncomeItem[]>([]);
  const [actualExpenses, setActualExpenses] = useState<ActualExpenseItem[]>([]);
  const [expenseProjections, setExpenseProjections] = useState<ExpenseProjectionsMap>({});
  const [isInitializing, setIsInitializing] = useState<boolean>(true);

  // Navigation & Global Control State
  const [activeMemberId, setActiveMemberId] = useState<MemberId>('ALL');
  const [activeModuleTab, setActiveModuleTab] = useState<ModuleTab>('assets');
  const [usdToThbRate, setUsdToThbRate] = useState<number>(INITIAL_USD_TO_THB_RATE);
  const [usdRateInput, setUsdRateInput] = useState<string>(INITIAL_USD_TO_THB_RATE.toFixed(2));
  const [btcUsdPrice, setBtcUsdPrice] = useState<number | null>(null);
  const [btcUsdSource, setBtcUsdSource] = useState<string | null>(null);
  const [stockPriceUpdatedAt, setStockPriceUpdatedAt] = useState<string | null>(null);
  const [btcPriceUpdatedAt, setBtcPriceUpdatedAt] = useState<string | null>(null);
  const [isRefreshingPrices, setIsRefreshingPrices] = useState<boolean>(false);
  const [priceFlashKey, setPriceFlashKey] = useState<number>(0);

  // Toast State
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Modal States
  const [assetModalOpen, setAssetModalOpen] = useState<boolean>(false);
  const [editingAsset, setEditingAsset] = useState<AssetItem | null>(null);

  const [debtModalOpen, setDebtModalOpen] = useState<boolean>(false);
  const [editingDebt, setEditingDebt] = useState<DebtItem | null>(null);

  const [incomeModalOpen, setIncomeModalOpen] = useState<boolean>(false);
  const [editingIncome, setEditingIncome] = useState<IncomeItem | null>(null);

  const [actualExpModalOpen, setActualExpModalOpen] = useState<boolean>(false);
  const [editingActualExp, setEditingActualExp] = useState<ActualExpenseItem | null>(null);

  const [ageModalOpen, setAgeModalOpen] = useState<boolean>(false);
  const [memberModalOpen, setMemberModalOpen] = useState<boolean>(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState<boolean>(false);
  const [syncModalOpen, setSyncModalOpen] = useState<boolean>(false);
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<{
    username: string;
    role: 'admin' | 'member';
  } | null>(null);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      window.location.href = '/login';
    }
  };

  // Persistence & Google Sheets Sync State
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('loading');
  const [sheetsMode, setSheetsMode] = useState<GoogleSheetsMode>('unconfigured');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const isHydratedRef = useRef<boolean>(false);
  const lastPersistedJsonRef = useRef<string>('');
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentSnapshot = useMemo<FamilyFinancialSnapshot>(
    () => ({
      familyMembers,
      assetCategories,
      debtCategories,
      incomeCategories,
      actualExpenseCategories,
      assets,
      debts,
      incomes,
      actualExpenses,
      expenseProjections,
      usdToThbRate,
    }),
    [
      familyMembers,
      assetCategories,
      debtCategories,
      incomeCategories,
      actualExpenseCategories,
      assets,
      debts,
      incomes,
      actualExpenses,
      expenseProjections,
      usdToThbRate,
    ]
  );

  const applySnapshot = useCallback(
    (snap: FamilyFinancialSnapshot, ownerUsername?: string) => {
      const fallbackSnapshot = createEmptyUserSnapshot(ownerUsername || 'ผู้ใช้');
      const rawMembers =
        Array.isArray(snap.familyMembers) && snap.familyMembers.length > 0
          ? snap.familyMembers
          : fallbackSnapshot.familyMembers;

      const concreteCount = rawMembers.filter((m) => m.id !== 'ALL').length;
      const normalizedMembers = rawMembers.map((m) => {
        if (m.id === 'ALL') {
          return {
            ...m,
            role: `ทั้งหมด ${concreteCount} คน`,
            birthDate: null,
            age: null,
          };
        }
        const birthDate = m.birthDate ?? null;
        const computedAge = birthDate
          ? calculateAgeFromBirthDate(birthDate) ?? m.age
          : m.age;
        return {
          ...m,
          birthDate,
          age: computedAge,
        };
      });

      const normalized: FamilyFinancialSnapshot = {
        familyMembers: normalizedMembers,
        assetCategories:
          Array.isArray(snap.assetCategories) && snap.assetCategories.length > 0
            ? snap.assetCategories
            : INITIAL_ASSET_CATEGORIES,
        debtCategories:
          Array.isArray(snap.debtCategories) && snap.debtCategories.length > 0
            ? snap.debtCategories
            : INITIAL_DEBT_CATEGORIES,
        incomeCategories:
          Array.isArray(snap.incomeCategories) && snap.incomeCategories.length > 0
            ? snap.incomeCategories
            : INITIAL_INCOME_CATEGORIES,
        actualExpenseCategories:
          Array.isArray(snap.actualExpenseCategories) && snap.actualExpenseCategories.length > 0
            ? snap.actualExpenseCategories
            : INITIAL_ACTUAL_EXPENSE_CATEGORIES,
        assets: Array.isArray(snap.assets) ? snap.assets : [],
        debts: Array.isArray(snap.debts) ? snap.debts : [],
        incomes: Array.isArray(snap.incomes) ? snap.incomes : [],
        actualExpenses: Array.isArray(snap.actualExpenses) ? snap.actualExpenses : [],
        expenseProjections: snap.expenseProjections || {},
        usdToThbRate:
          typeof snap.usdToThbRate === 'number' && snap.usdToThbRate > 0
            ? snap.usdToThbRate
            : INITIAL_USD_TO_THB_RATE,
      };

      lastPersistedJsonRef.current = JSON.stringify(normalized);
      setFamilyMembers(normalized.familyMembers);
      setAssetCategories(normalized.assetCategories);
      setDebtCategories(normalized.debtCategories);
      setIncomeCategories(normalized.incomeCategories);
      setActualExpenseCategories(normalized.actualExpenseCategories);
      setAssets(normalized.assets);
      setDebts(normalized.debts);
      setIncomes(normalized.incomes);
      setActualExpenses(normalized.actualExpenses);
      setExpenseProjections(normalized.expenseProjections);
      setUsdToThbRate(normalized.usdToThbRate);
      setUsdRateInput(normalized.usdToThbRate.toFixed(2));

      const latestStockTs = normalized.assets
        .filter((a) => (a.categoryId === 'us_stock' || a.categoryId === 'thai_stock') && a.priceUpdatedAt)
        .map((a) => a.priceUpdatedAt as string)
        .sort()
        .pop();
      if (latestStockTs) {
        setStockPriceUpdatedAt((prev) => prev ?? latestStockTs);
      }

      const btcAssets = normalized.assets.filter((a) => a.categoryId === 'btc');
      const latestBtcAsset = btcAssets
        .filter((a) => a.priceUpdatedAt)
        .sort((a, b) => (a.priceUpdatedAt || '').localeCompare(b.priceUpdatedAt || ''))
        .pop();
      const fallbackBtcAsset = latestBtcAsset || btcAssets[0];
      if (fallbackBtcAsset && fallbackBtcAsset.currency === 'USD' && fallbackBtcAsset.price > 0) {
        setBtcUsdPrice((prev) => prev ?? fallbackBtcAsset.price);
        if (fallbackBtcAsset.priceSource) {
          setBtcUsdSource((prev) => prev ?? fallbackBtcAsset.priceSource ?? null);
        }
      }
      if (latestBtcAsset?.priceUpdatedAt) {
        setBtcPriceUpdatedAt((prev) => prev ?? latestBtcAsset.priceUpdatedAt ?? null);
      }
    },
    []
  );

  useEffect(() => {
    if (isInitializing) return;
    let cancelled = false;

    async function fetchInitialBtcQuote() {
      try {
        const res = await fetch('/api/market-prices', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        if (data?.btcUsd && typeof data.btcUsd.price === 'number' && data.btcUsd.price > 0) {
          setBtcUsdPrice(data.btcUsd.price);
          setBtcUsdSource(data.btcUsd.source || 'CoinGecko / Binance');
          setBtcPriceUpdatedAt(data.fetchedAt || data.btcUsd.asOf || new Date().toISOString());
        }
      } catch {
        return;
      }
    }

    fetchInitialBtcQuote();
    return () => {
      cancelled = true;
    };
  }, [isInitializing]);

  const showToast = useCallback((message: string, isError = false) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, isError }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const persistSnapshotToGoogleSheets = useCallback(
    async (snap: FamilyFinancialSnapshot, showSuccessToast = false) => {
      setSyncStatus('saving_sheets');
      setSyncError(null);
      try {
        const res = await fetch('/api/family-data', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ snapshot: snap }),
        });
        const data = await res.json();
        if (!res.ok || !data?.ok) {
          throw new Error(data?.error || 'บันทึกลง Google Sheets ไม่สำเร็จ');
        }
        setSyncStatus('saved_sheets');
        setLastSyncedAt(data.updatedAt || new Date().toISOString());
        if (showSuccessToast) {
          showToast('บันทึกลง Google Sheets เรียบร้อยแล้ว');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'ไม่สามารถบันทึก Google Sheets ได้';
        setSyncStatus('error');
        setSyncError(msg);
        showToast(`ซิงค์ Google Sheets ล้มเหลว: ${msg}`, true);
      }
    },
    [showToast]
  );

  // Initial Load: authenticate session & hydrate strictly for the logged-in user
  useEffect(() => {
    let cancelled = false;

    async function hydrateData() {
      try {
        const res = await fetch('/api/family-data', { cache: 'no-store' });
        if (res.status === 401) {
          window.location.href = '/login';
          return;
        }

        const data = await res.json();
        if (cancelled) return;

        const username = typeof data?.username === 'string' ? data.username : '';
        const role = data?.role === 'admin' ? 'admin' : 'member';
        if (username) {
          setCurrentUser({ username, role });
        }

        const mode: GoogleSheetsMode = data?.mode || 'unconfigured';
        setSheetsMode(mode);

        let userLocalSnap: FamilyFinancialSnapshot | null = null;
        if (username) {
          try {
            const raw = window.localStorage.getItem(getUserStorageKey(username));
            if (raw) {
              const parsed = JSON.parse(raw) as FamilyFinancialSnapshot;
              if (parsed && Array.isArray(parsed.familyMembers) && parsed.familyMembers.length > 0) {
                userLocalSnap = parsed;
              }
            }
          } catch {
            // Ignore corrupted localStorage
          }
        }

        if (!res.ok) {
          const fallbackSnap = userLocalSnap ?? createEmptyUserSnapshot(username || 'ผู้ใช้');
          applySnapshot(fallbackSnap, username);
          setActiveMemberId('ALL');
          setSyncStatus('error');
          setSyncError(data?.error || 'ไม่สามารถเชื่อมต่อ Google Sheets ได้');
          setIsInitializing(false);
          isHydratedRef.current = true;
          return;
        }

        if (!data?.configured) {
          const chosenSnap =
            data?.hasData && data?.snapshot
              ? (data.snapshot as FamilyFinancialSnapshot)
              : userLocalSnap ?? (data?.snapshot as FamilyFinancialSnapshot) ?? createEmptyUserSnapshot(username);
          applySnapshot(chosenSnap, username);
          if (username) {
            try {
              window.localStorage.setItem(getUserStorageKey(username), JSON.stringify(chosenSnap));
            } catch {
              // Ignore quota errors
            }
          }
          setLastSyncedAt(chosenSnap.updatedAt || null);
          setActiveMemberId('ALL');
          setSyncStatus('local_only');
          setIsInitializing(false);
          isHydratedRef.current = true;
          return;
        }

        if (data.hasData && data.snapshot) {
          applySnapshot(data.snapshot, username);
          if (username) {
            try {
              window.localStorage.setItem(getUserStorageKey(username), JSON.stringify(data.snapshot));
            } catch {
              // Ignore quota errors
            }
          }
          setLastSyncedAt(data.snapshot.updatedAt || new Date().toISOString());
          setActiveMemberId('ALL');
          setSyncStatus('saved_sheets');
          setIsInitializing(false);
          isHydratedRef.current = true;
        } else {
          // Fresh account or empty sheet -> apply user's fresh snapshot and save it
          const seedSnapshot: FamilyFinancialSnapshot =
            userLocalSnap ??
            (data.snapshot as FamilyFinancialSnapshot) ??
            createEmptyUserSnapshot(username);
          applySnapshot(seedSnapshot, username);
          if (username) {
            try {
              window.localStorage.setItem(getUserStorageKey(username), JSON.stringify(seedSnapshot));
            } catch {
              // Ignore quota errors
            }
          }
          setActiveMemberId('ALL');
          setIsInitializing(false);
          isHydratedRef.current = true;
          await persistSnapshotToGoogleSheets(seedSnapshot, false);
          if (!cancelled) {
            showToast(`สร้างพื้นที่ข้อมูลใหม่สำหรับ "${username}" เรียบร้อยแล้ว`);
          }
        }
      } catch (err) {
        if (cancelled) return;
        applySnapshot(createEmptyUserSnapshot('ผู้ใช้'));
        setActiveMemberId('ALL');
        setSyncStatus('local_only');
        setSyncError(err instanceof Error ? err.message : null);
        setIsInitializing(false);
        isHydratedRef.current = true;
      }
    }

    hydrateData();
    return () => {
      cancelled = true;
    };
  }, [applySnapshot, persistSnapshotToGoogleSheets, showToast]);

  // Auto-save whenever any financial data changes (scoped to currentUser)
  useEffect(() => {
    if (!isHydratedRef.current || !currentUser?.username) return;

    const serialized = JSON.stringify(currentSnapshot);
    if (serialized === lastPersistedJsonRef.current) {
      return;
    }
    lastPersistedJsonRef.current = serialized;

    const stamped: FamilyFinancialSnapshot = {
      ...currentSnapshot,
      updatedAt: new Date().toISOString(),
    };

    try {
      window.localStorage.setItem(
        getUserStorageKey(currentUser.username),
        JSON.stringify(stamped)
      );
    } catch {
      // Ignore storage quota issues
    }

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    if (sheetsMode === 'unconfigured') {
      setLastSyncedAt(stamped.updatedAt ?? null);
      setSyncStatus('local_only');
      autoSaveTimerRef.current = setTimeout(() => {
        fetch('/api/family-data', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ snapshot: stamped }),
        }).catch(() => {
          // Ignore transient local save error
        });
      }, 500);
      return () => {
        if (autoSaveTimerRef.current) {
          clearTimeout(autoSaveTimerRef.current);
        }
      };
    }

    setSyncStatus('saving_sheets');
    autoSaveTimerRef.current = setTimeout(() => {
      persistSnapshotToGoogleSheets(stamped, false);
    }, 800);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [currentSnapshot, currentUser, sheetsMode, persistSnapshotToGoogleSheets]);

  const handleReloadFromSheets = async () => {
    setSyncStatus('loading');
    setSyncError(null);
    try {
      const res = await fetch('/api/family-data', { cache: 'no-store' });
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'โหลดข้อมูลจาก Google Sheets ไม่สำเร็จ');
      }
      const username =
        typeof data?.username === 'string'
          ? data.username
          : currentUser?.username || '';
      if (data?.hasData && data.snapshot) {
        applySnapshot(data.snapshot, username);
        if (username) {
          window.localStorage.setItem(
            getUserStorageKey(username),
            JSON.stringify(data.snapshot)
          );
        }
        setLastSyncedAt(data.snapshot.updatedAt || new Date().toISOString());
        setSyncStatus('saved_sheets');
        showToast('โหลดข้อมูลล่าสุดจาก Google Sheets เรียบร้อยแล้ว');
      } else {
        setSyncStatus('saved_sheets');
        showToast('ไม่พบข้อมูลใน Google Sheets', true);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'โหลดข้อมูลไม่สำเร็จ';
      setSyncStatus('error');
      setSyncError(msg);
      showToast(msg, true);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(currentSnapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `family-financial-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('ดาวน์โหลดไฟล์สำรองข้อมูล JSON เรียบร้อยแล้ว');
  };

  // Exchange Rate Update
  const handleExchangeRateCommit = (val: string) => {
    const parsed = parseFloat(val);
    if (!isNaN(parsed) && parsed > 0) {
      setUsdToThbRate(parsed);
      setUsdRateInput(parsed.toFixed(2));
      showToast(`อัปเดตเรต USD/THB เป็น ${parsed.toFixed(2)} บาท`);
    } else {
      setUsdRateInput(usdToThbRate.toFixed(2));
    }
  };

  // Live Market Price Refresh (Yahoo Finance + CoinGecko/Binance + SEC/Daily Thai Fund NAV + USD/THB)
  const handleRefreshLivePrices = async () => {
    if (isRefreshingPrices) return;
    setIsRefreshingPrices(true);

    try {
      const marketAssets = assets.filter((a) => {
        const cat = assetCategories.find((c) => c.id === a.categoryId);
        return cat?.type === 'market';
      });

      const res = await fetch('/api/market-prices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          includeExchangeRate: true,
          items: marketAssets.map((a) => ({
            id: a.id,
            symbol: a.symbol,
            ticker: a.ticker,
            categoryId: a.categoryId,
            currency: a.currency,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'ไม่สามารถดึงราคาตลาดล่าสุดได้');
      }

      const resultById = new Map<
        number,
        {
          price: number | null;
          currency: 'THB' | 'USD';
          source: string;
          asOf?: string;
          resolvedTicker?: string;
          error?: string;
        }
      >();

      let updatedCount = 0;
      const missingLabels: string[] = [];

      if (Array.isArray(data.results)) {
        for (const r of data.results) {
          if (typeof r.id === 'number') {
            resultById.set(r.id, r);
          }
          if (typeof r.price === 'number' && r.price > 0) {
            updatedCount += 1;
          } else if (r.symbol) {
            missingLabels.push(r.resolvedTicker || r.symbol);
          }
        }
      }

      setAssets((prev) =>
        prev.map((a) => {
          const updated = resultById.get(a.id);
          if (updated && typeof updated.price === 'number' && updated.price > 0) {
            return {
              ...a,
              price: updated.price,
              currency: updated.currency || a.currency,
              priceSource: updated.source,
              priceUpdatedAt: updated.asOf || data.fetchedAt,
            };
          }
          return a;
        })
      );

      const fetchedTimestamp = data.fetchedAt || new Date().toISOString();
      const stockCategoryIds = new Set(['us_stock', 'thai_stock']);
      let updatedStockCount = 0;
      let updatedBtcCount = 0;

      for (const a of marketAssets) {
        const updated = resultById.get(a.id);
        if (updated && typeof updated.price === 'number' && updated.price > 0) {
          if (stockCategoryIds.has(a.categoryId)) updatedStockCount += 1;
          if (a.categoryId === 'btc') updatedBtcCount += 1;
        }
      }

      if (updatedStockCount > 0) {
        setStockPriceUpdatedAt(fetchedTimestamp);
      }

      let btcNote = '';
      if (data.btcUsd && typeof data.btcUsd.price === 'number' && data.btcUsd.price > 0) {
        setBtcUsdPrice(data.btcUsd.price);
        setBtcUsdSource(data.btcUsd.source || 'CoinGecko / Binance');
        setBtcPriceUpdatedAt(fetchedTimestamp);
        btcNote = ` • BTC $${data.btcUsd.price.toLocaleString('en-US', {
          maximumFractionDigits: 2,
        })}`;
      } else if (updatedBtcCount > 0) {
        setBtcPriceUpdatedAt(fetchedTimestamp);
      }

      let fxNote = '';
      if (data.usdToThb && typeof data.usdToThb.rate === 'number' && data.usdToThb.rate > 0) {
        setUsdToThbRate(data.usdToThb.rate);
        setUsdRateInput(data.usdToThb.rate.toFixed(2));
        fxNote = ` • USD/THB ${data.usdToThb.rate.toFixed(2)} ฿`;
      }

      setPriceFlashKey((k) => k + 1);
      showToast(
        `อัปเดตราคาจริงสำเร็จ ${updatedCount}/${marketAssets.length} รายการ${fxNote}${btcNote}`
      );

      if (missingLabels.length > 0) {
        showToast(
          `ไม่พบรหัสราคาสำหรับ: ${missingLabels.join(', ')} (แก้ไขรหัส Ticker ได้ในปุ่มแก้ไข)`,
          true
        );
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการอัปเดตราคาตลาดจริง',
        true
      );
    } finally {
      setIsRefreshingPrices(false);
    }
  };

  // Active Member Object
  const activeMember = useMemo(
    () => familyMembers.find((m) => m.id === activeMemberId) ?? familyMembers[0],
    [familyMembers, activeMemberId]
  );

  // Top-Level KPI Calculations
  const summaryStats = useMemo(() => {
    const mAssets =
      activeMemberId === 'ALL' ? assets : assets.filter((a) => a.memberId === activeMemberId);
    const mDebts =
      activeMemberId === 'ALL' ? debts : debts.filter((d) => d.memberId === activeMemberId);
    const mIncomes =
      activeMemberId === 'ALL' ? incomes : incomes.filter((i) => i.memberId === activeMemberId);
    const mActualExp =
      activeMemberId === 'ALL'
        ? actualExpenses
        : actualExpenses.filter((e) => e.memberId === activeMemberId);

    let totalAssets = 0;
    let marketAssets = 0;
    let insAssets = 0;

    mAssets.forEach((a) => {
      const val = getAssetThbValue(a, assetCategories, usdToThbRate);
      totalAssets += val;
      const cat = assetCategories.find((c) => c.id === a.categoryId);
      if (cat?.type === 'market') marketAssets += val;
      else insAssets += val;
    });

    const totalDebts = mDebts.reduce((s, d) => s + (Number(d.balance) || 0), 0);
    const totalIncome = mIncomes.reduce((s, i) => s + (Number(i.annualAmount) || 0), 0);
    const totalActualExp = mActualExp.reduce((s, e) => s + (Number(e.annualAmount) || 0), 0);

    let totalProjectedExp = 0;
    if (activeMemberId === 'ALL') {
      familyMembers
        .filter((m) => m.id !== 'ALL')
        .forEach((m) => {
          totalProjectedExp += calculateMemberProjection(m, expenseProjections).grandTotal;
        });
    } else {
      totalProjectedExp = calculateMemberProjection(activeMember, expenseProjections).grandTotal;
    }

    const netWorth = totalAssets - totalDebts;
    const netCashflow = totalIncome - totalActualExp;
    const savingsRate = totalIncome > 0 ? ((netCashflow / totalIncome) * 100).toFixed(1) : '0';
    const debtToAssetRatio = totalAssets > 0 ? ((totalDebts / totalAssets) * 100).toFixed(1) : '0';
    const marketPct = totalAssets > 0 ? ((marketAssets / totalAssets) * 100).toFixed(0) : '0';
    const insPct = totalAssets > 0 ? ((insAssets / totalAssets) * 100).toFixed(0) : '0';

    return {
      totalAssets,
      assetCount: mAssets.length,
      marketPct,
      insPct,
      totalDebts,
      debtCount: mDebts.length,
      totalIncome,
      totalActualExp,
      totalProjectedExp,
      netWorth,
      netCashflow,
      savingsRate,
      debtToAssetRatio,
    };
  }, [
    activeMemberId,
    activeMember,
    familyMembers,
    assets,
    debts,
    incomes,
    actualExpenses,
    assetCategories,
    usdToThbRate,
    expenseProjections,
  ]);

  // CRUD Handlers: Assets
  const handleSaveAsset = (payload: AssetItem, isEdit: boolean) => {
    setAssets((prev) =>
      isEdit ? prev.map((x) => (x.id === payload.id ? payload : x)) : [payload, ...prev]
    );
    if (payload.priceUpdatedAt) {
      if (payload.categoryId === 'us_stock' || payload.categoryId === 'thai_stock') {
        setStockPriceUpdatedAt(payload.priceUpdatedAt);
      } else if (payload.categoryId === 'btc') {
        setBtcPriceUpdatedAt(payload.priceUpdatedAt);
        if (payload.currency === 'USD' && payload.price > 0) {
          setBtcUsdPrice(payload.price);
          if (payload.priceSource) setBtcUsdSource(payload.priceSource);
        }
      }
    }
    setAssetModalOpen(false);
    setEditingAsset(null);
    showToast('บันทึกข้อมูลสินทรัพย์เรียบร้อย');
  };

  const handleDeleteAsset = (id: number) => {
    setAssets((prev) => prev.filter((x) => x.id !== id));
    showToast('ลบรายการเรียบร้อยแล้ว');
  };

  // CRUD Handlers: Debts
  const handleSaveDebt = (payload: DebtItem, isEdit: boolean) => {
    setDebts((prev) =>
      isEdit ? prev.map((x) => (x.id === payload.id ? payload : x)) : [payload, ...prev]
    );
    setDebtModalOpen(false);
    setEditingDebt(null);
    showToast('บันทึกข้อมูลหนี้สินเรียบร้อย');
  };

  const handleDeleteDebt = (id: number) => {
    setDebts((prev) => prev.filter((x) => x.id !== id));
    showToast('ลบรายการเรียบร้อยแล้ว');
  };

  // CRUD Handlers: Incomes
  const handleSaveIncome = (payload: IncomeItem, isEdit: boolean) => {
    setIncomes((prev) =>
      isEdit ? prev.map((x) => (x.id === payload.id ? payload : x)) : [payload, ...prev]
    );
    setIncomeModalOpen(false);
    setEditingIncome(null);
    showToast('บันทึกข้อมูลรายได้ต่อปีเรียบร้อย');
  };

  const handleDeleteIncome = (id: number) => {
    setIncomes((prev) => prev.filter((x) => x.id !== id));
    showToast('ลบรายการเรียบร้อยแล้ว');
  };

  // CRUD Handlers: Actual Expenses & Projections
  const handleSaveActualExpense = (payload: ActualExpenseItem, isEdit: boolean) => {
    setActualExpenses((prev) =>
      isEdit ? prev.map((x) => (x.id === payload.id ? payload : x)) : [payload, ...prev]
    );
    setActualExpModalOpen(false);
    setEditingActualExp(null);
    showToast('บันทึกค่าใช้จ่ายจริงเรียบร้อย');
  };

  const handleDeleteActualExpense = (id: number) => {
    setActualExpenses((prev) => prev.filter((x) => x.id !== id));
    showToast('ลบรายการเรียบร้อยแล้ว');
  };

  const handleUpdateProjectionRate = (
    memberId: ConcreteMemberId,
    field: keyof MemberExpenseProjectionRate,
    value: number,
    notify = false
  ) => {
    setExpenseProjections((prev) => ({
      ...prev,
      [memberId]: {
        ...prev[memberId],
        [field]: value,
      },
    }));
    if (notify) {
      showToast('อัปเดตตัวเลขประมาณการค่าใช้จ่ายเรียบร้อยแล้ว');
    }
  };

  // Family Birth Dates Save Handler (dd.mm.yyyy CE)
  const handleSaveMemberBirthDates = (birthDates: Record<ConcreteMemberId, string>) => {
    setFamilyMembers((prev) =>
      prev.map((m) => {
        if (m.id === 'ALL') return m;
        const nextDob = birthDates[m.id] ?? m.birthDate;
        const nextAge = nextDob ? calculateAgeFromBirthDate(nextDob) ?? m.age : m.age;
        return { ...m, birthDate: nextDob, age: nextAge };
      })
    );
    setAgeModalOpen(false);
    showToast('อัปเดตวันเดือนปีเกิดสมาชิกและคำนวณประมาณการค่าใช้จ่ายใหม่แล้ว');
  };

  // Family Member CRUD Handlers (Add / Edit / Delete)
  const handleSaveMember = (
    memberInput: Omit<FamilyMember, 'id' | 'age'> & { id?: ConcreteMemberId }
  ) => {
    const computedAge = calculateAgeFromBirthDate(memberInput.birthDate) ?? 0;

    if (memberInput.id) {
      const targetId = memberInput.id;
      setFamilyMembers((prev) =>
        prev.map((m) =>
          m.id === targetId
            ? {
                ...m,
                name: memberInput.name,
                role: memberInput.role,
                group: memberInput.group,
                birthDate: memberInput.birthDate,
                age: computedAge,
                targetAge: memberInput.targetAge,
                color: memberInput.color,
                icon: memberInput.icon,
              }
            : m
        )
      );

      setExpenseProjections((prev) => {
        const existing = prev[targetId];
        if (memberInput.group === 'parent') {
          return {
            ...prev,
            [targetId]: { annualGeneral: existing?.annualGeneral ?? 0 },
          };
        }
        return {
          ...prev,
          [targetId]: {
            annualEducation: existing?.annualEducation ?? 0,
            annualInsurance: existing?.annualInsurance ?? 0,
            annualGeneral: existing?.annualGeneral ?? 0,
          },
        };
      });

      showToast(`อัปเดตข้อมูลสมาชิก "${memberInput.name}" เรียบร้อยแล้ว`);
      return;
    }

    const newId: ConcreteMemberId = `mem_${Date.now()}`;
    const newMember: FamilyMember = {
      id: newId,
      name: memberInput.name,
      role: memberInput.role,
      group: memberInput.group,
      birthDate: memberInput.birthDate,
      age: computedAge,
      targetAge: memberInput.targetAge,
      color: memberInput.color,
      icon: memberInput.icon,
    };

    setFamilyMembers((prev) => {
      const next = [...prev, newMember];
      const concreteCount = next.filter((m) => m.id !== 'ALL').length;
      return next.map((m) =>
        m.id === 'ALL' ? { ...m, role: `ทั้งหมด ${concreteCount} คน` } : m
      );
    });

    setExpenseProjections((prev) => ({
      ...prev,
      [newId]:
        memberInput.group === 'parent'
          ? { annualGeneral: 0 }
          : { annualEducation: 0, annualInsurance: 0, annualGeneral: 0 },
    }));

    showToast(`เพิ่มสมาชิก "${memberInput.name}" เรียบร้อยแล้ว`);
  };

  const handleDeleteMember = (memberId: ConcreteMemberId) => {
    const concreteMembers = familyMembers.filter((m) => m.id !== 'ALL');
    if (concreteMembers.length <= 1) {
      showToast('ต้องมีสมาชิกอย่างน้อย 1 คนในระบบ', true);
      return;
    }

    const target = familyMembers.find((m) => m.id === memberId);

    setFamilyMembers((prev) => {
      const filtered = prev.filter((m) => m.id !== memberId);
      const concreteCount = filtered.filter((m) => m.id !== 'ALL').length;
      return filtered.map((m) =>
        m.id === 'ALL' ? { ...m, role: `ทั้งหมด ${concreteCount} คน` } : m
      );
    });

    setAssets((prev) => prev.filter((a) => a.memberId !== memberId));
    setDebts((prev) => prev.filter((d) => d.memberId !== memberId));
    setIncomes((prev) => prev.filter((i) => i.memberId !== memberId));
    setActualExpenses((prev) => prev.filter((e) => e.memberId !== memberId));
    setExpenseProjections((prev) => {
      const next = { ...prev };
      delete next[memberId];
      return next;
    });

    if (activeMemberId === memberId) {
      setActiveMemberId('ALL');
    }

    showToast(`ลบสมาชิก "${target?.name ?? memberId}" เรียบร้อยแล้ว`);
  };

  // Universal Category Manager Handlers
  const handleAddCategory = (
    domain: ModuleTab,
    name: string,
    assetType: AssetCategoryType
  ) => {
    const palette = ['#0ea5e9', '#14b8a6', '#8b5cf6', '#ec4899', '#f97316', '#6366f1'];
    const newId = 'cat_' + Date.now();

    if (domain === 'assets') {
      setAssetCategories((prev) => [
        ...prev,
        {
          id: newId,
          name,
          type: assetType,
          defaultCurrency: 'THB',
          color: palette[prev.length % palette.length],
        },
      ]);
    } else if (domain === 'liabilities') {
      setDebtCategories((prev) => [
        ...prev,
        { id: newId, name, color: '#e11d48', icon: 'fa-file-invoice-dollar' },
      ]);
    } else if (domain === 'income') {
      setIncomeCategories((prev) => [...prev, { id: newId, name }]);
    } else if (domain === 'expenses') {
      setActualExpenseCategories((prev) => [...prev, { id: newId, name }]);
    }

    showToast(`เพิ่มหมวดหมู่ "${name}" เรียบร้อยแล้ว`);
  };

  const handleDeleteCategory = (domain: ModuleTab, catId: string) => {
    const isInUse =
      (domain === 'assets' && assets.some((x) => x.categoryId === catId)) ||
      (domain === 'liabilities' && debts.some((x) => x.categoryId === catId)) ||
      (domain === 'income' && incomes.some((x) => x.categoryId === catId)) ||
      (domain === 'expenses' && actualExpenses.some((x) => x.categoryId === catId));

    if (isInUse) {
      showToast('ไม่สามารถลบหมวดหมู่ที่มีรายการใช้งานอยู่ได้', true);
      return;
    }

    if (domain === 'assets') {
      setAssetCategories((prev) => prev.filter((c) => c.id !== catId));
    } else if (domain === 'liabilities') {
      setDebtCategories((prev) => prev.filter((c) => c.id !== catId));
    } else if (domain === 'income') {
      setIncomeCategories((prev) => prev.filter((c) => c.id !== catId));
    } else if (domain === 'expenses') {
      setActualExpenseCategories((prev) => prev.filter((c) => c.id !== catId));
    }

    showToast('ลบหมวดหมู่เรียบร้อยแล้ว');
  };

  const activeMemberAge = getMemberAge(activeMember);
  const activeYearsLeft =
    activeMember && activeMemberAge !== null && activeMember.targetAge !== null
      ? Math.max(0, activeMember.targetAge - activeMemberAge)
      : null;

  const concreteMemberNamesText = useMemo(
    () =>
      familyMembers
        .filter((m) => m.id !== 'ALL')
        .map((m) => m.name)
        .join(', '),
    [familyMembers]
  );

  if (isInitializing || !activeMember) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-8 py-10 text-center max-w-sm w-full">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center shadow-md mb-4">
            <i className="fa-solid fa-spinner fa-spin text-xl" />
          </div>
          <h2 className="font-bold text-slate-900 text-base">
            กำลังโหลดข้อมูลบัญชีของคุณ...
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            ระบบกำลังเตรียมข้อมูลครอบครัวและรายการทางการเงินเฉพาะบัญชีของคุณ
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-slate-800 antialiased pb-20">
      {/* Top Navigation & Global Controls */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between py-3 gap-3">
            {/* Brand Title */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white shadow-md">
                  <i className="fa-solid fa-scale-balanced text-lg" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                      Family Wealth &amp; Financial Planner
                    </h1>
                    {currentUser && (
                      <span className="text-[11px] bg-slate-100 text-slate-700 border border-slate-200 px-2 py-0.5 rounded-full font-medium inline-flex items-center gap-1">
                        <i className="fa-solid fa-user text-[10px] text-blue-600" />
                        {currentUser.username}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    สินทรัพย์ • หนี้สิน • รายได้ • ค่าใช้จ่ายจริง &amp; ประมาณการอนาคต
                  </p>
                </div>
              </div>
            </div>

            {/* Global Action Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Exchange Rate Pill */}
              <div className="flex items-center gap-1.5 bg-slate-100 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs">
                <span className="text-slate-500 font-medium">
                  <i className="fa-solid fa-globe text-blue-500 mr-1" />
                  USD/THB:
                </span>
                <input
                  type="number"
                  step="0.05"
                  value={usdRateInput}
                  onChange={(e) => setUsdRateInput(e.target.value)}
                  onBlur={(e) => handleExchangeRateCommit(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleExchangeRateCommit(usdRateInput);
                    }
                  }}
                  aria-label="อัตราแลกเปลี่ยน USD/THB"
                  className="w-16 bg-white border border-slate-300 rounded-lg px-1 py-0.5 text-center font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <span className="text-slate-500">฿</span>
              </div>

              <div
                key={`btc-usd-${priceFlashKey}`}
                title={btcUsdSource ? `แหล่งข้อมูล: ${btcUsdSource}` : 'ราคา BTC/USD ล่าสุด'}
                className={`flex items-center gap-1.5 bg-amber-50 px-2.5 py-1.5 rounded-xl border border-amber-200 text-xs ${
                  priceFlashKey > 0 ? 'price-flash' : ''
                }`}
              >
                <span className="text-amber-700 font-medium">
                  <i className="fa-brands fa-btc text-amber-500 mr-1" />
                  BTC/USD:
                </span>
                <span className="font-bold text-slate-900">
                  {btcUsdPrice !== null
                    ? `$${btcUsdPrice.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}`
                    : '--'}
                </span>
              </div>

              {/* Refresh Market Prices */}
              <button
                type="button"
                disabled={isRefreshingPrices}
                onClick={handleRefreshLivePrices}
                className="flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-xl text-xs font-medium transition active:scale-95 cursor-pointer disabled:opacity-60"
              >
                <i className={`fa-solid fa-rotate ${isRefreshingPrices ? 'fa-spin' : ''}`} />
                <span>
                  {isRefreshingPrices ? 'กำลังดึงราคาตลาด...' : 'อัปเดตราคาหุ้น/กองทุน/คริปโต'}
                </span>
              </button>

              {/* Family Birth Dates Settings */}
              <button
                type="button"
                onClick={() => setAgeModalOpen(true)}
                className="flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 px-3 py-1.5 rounded-xl text-xs font-medium transition active:scale-95 cursor-pointer"
              >
                <i className="fa-solid fa-cake-candles text-amber-600" />
                <span>ตั้งค่าวันเกิดสมาชิก</span>
              </button>

              {/* Google Sheets Sync Status Pill */}
              <button
                type="button"
                onClick={() => setSyncModalOpen(true)}
                title="สถานะการบันทึกอัตโนมัติลง Google Sheets"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition active:scale-95 cursor-pointer ${
                  syncStatus === 'saved_sheets'
                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                    : syncStatus === 'saving_sheets' || syncStatus === 'loading'
                      ? 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200'
                      : syncStatus === 'error'
                        ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
                }`}
              >
                <i
                  className={`fa-solid ${
                    syncStatus === 'saved_sheets'
                      ? 'fa-table text-emerald-600'
                      : syncStatus === 'saving_sheets' || syncStatus === 'loading'
                        ? 'fa-spinner fa-spin text-blue-600'
                        : syncStatus === 'error'
                          ? 'fa-triangle-exclamation text-rose-600'
                          : 'fa-table text-emerald-600'
                  }`}
                />
                <span>
                  {syncStatus === 'saved_sheets'
                    ? 'Google Sheets: บันทึกแล้ว'
                    : syncStatus === 'saving_sheets'
                      ? 'กำลังบันทึก Sheets...'
                      : syncStatus === 'loading'
                        ? 'กำลังโหลดข้อมูล...'
                        : syncStatus === 'error'
                          ? 'ซิงค์ Sheets ผิดพลาด'
                          : 'เชื่อม Google Sheets'}
                </span>
              </button>

              {/* Manage Family Members */}
              <button
                type="button"
                onClick={() => setMemberModalOpen(true)}
                className="flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 px-3 py-1.5 rounded-xl text-xs font-medium transition active:scale-95 cursor-pointer"
              >
                <i className="fa-solid fa-users-gear text-indigo-600" />
                <span>จัดการสมาชิก</span>
              </button>

              {/* Manage Categories */}
              <button
                type="button"
                onClick={() => setCategoryModalOpen(true)}
                className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-xl text-xs font-medium transition active:scale-95 cursor-pointer"
              >
                <i className="fa-solid fa-sliders text-slate-500" />
                <span>เพิ่ม-ลดหมวดหมู่</span>
              </button>

              {/* Admin Console Button (Visible only to Admin role) */}
              {currentUser?.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = '/admin';
                  }}
                  className="flex items-center gap-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 px-3 py-1.5 rounded-xl text-xs font-semibold transition active:scale-95 cursor-pointer"
                >
                  <i className="fa-solid fa-user-shield text-purple-600" />
                  <span>Admin (จัดการผู้ใช้)</span>
                </button>
              )}

              {/* Logout */}
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={handleLogout}
                className="flex items-center gap-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 px-3 py-1.5 rounded-xl text-xs font-medium transition active:scale-95 cursor-pointer disabled:opacity-60"
              >
                <i className="fa-solid fa-right-from-bracket" />
                <span>{isLoggingOut ? 'กำลังออก...' : 'ออกจากระบบ'}</span>
              </button>
            </div>
          </div>

          {/* Family Member Selector Pills */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-2.5 border-t border-slate-100">
            {familyMembers.map((m) => {
              const isActive = m.id === activeMemberId;
              const memberAge = getMemberAge(m);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setActiveMemberId(m.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-600/20'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <i className={`fa-solid ${m.icon} text-xs`} />
                  <span>{m.name}</span>
                  <span
                    className={`text-[11px] px-1.5 py-0.5 rounded-md ${
                      isActive ? 'bg-blue-500 text-white' : 'bg-white text-slate-500'
                    }`}
                  >
                    {m.role}
                    {memberAge !== null ? ` • ${memberAge} ปี` : ''}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMemberModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-dashed border-indigo-300 transition cursor-pointer shrink-0"
            >
              <i className="fa-solid fa-user-plus text-xs" />
              <span>เพิ่ม/แก้ไขสมาชิก</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Container */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-xs sm:text-sm font-medium text-white transition-all ${
              t.isError ? 'bg-rose-600' : 'bg-slate-900'
            }`}
          >
            <i
              className={`fa-solid ${
                t.isError ? 'fa-circle-exclamation' : 'fa-circle-check text-emerald-400'
              }`}
            />
            <span>{t.message}</span>
          </div>
        ))}
      </div>

      {/* Main Dashboard Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6">
        {/* Active Member Context Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white text-xl font-bold shadow-sm shrink-0 ${activeMember.color}`}
            >
              <i className={`fa-solid ${activeMember.icon}`} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                  {activeMemberId === 'ALL'
                    ? 'ภาพรวมการเงินทั้งครอบครัว'
                    : `ข้อมูลการเงินของ: ${activeMember.name}`}
                </h2>
                <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700">
                  {activeMember.role}
                </span>
                {activeMemberAge !== null && activeMember.targetAge !== null && (
                  <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                    {activeMember.birthDate ? `เกิด ${activeMember.birthDate} • ` : ''}อายุ{' '}
                    {activeMemberAge} ปี (ประมาณการถึง {activeMember.targetAge} ปี • เหลือ{' '}
                    {activeYearsLeft} ปี)
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                {activeMemberId === 'ALL'
                  ? `สรุปฐานะทางการเงิน กระแสเงินสด และประมาณการค่าใช้จ่ายระยะยาวของ ${concreteMemberNamesText || 'สมาชิกในครอบครัว'}`
                  : `แสดงรายการสินทรัพย์ หนี้สิน รายได้ต่อปี ค่าใช้จ่ายจริง และประมาณการค่าใช้จ่ายในอนาคตของ${activeMember.name}`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 border-t sm:border-t-0 pt-2.5 sm:pt-0 border-slate-100">
            <div className="text-left sm:text-right space-y-0.5">
              <div className="text-[11px] text-slate-500">
                <i className="fa-solid fa-chart-line text-blue-500 mr-1" />
                ดึงราคาหุ้นล่าสุด:{' '}
                <span className="font-semibold text-slate-700">
                  {formatDateTimeTH(stockPriceUpdatedAt)}
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                <i className="fa-brands fa-btc text-amber-500 mr-1" />
                ดึงราคา BTC ล่าสุด:{' '}
                <span className="font-semibold text-slate-700">
                  {formatDateTimeTH(btcPriceUpdatedAt)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* TOP LEVEL SUMMARY: Net Worth & Annual Cashflow + 4 Pillars */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left 5 Cols: Net Worth & Net Annual Cashflow */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
            {/* Net Worth Card */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white p-5 rounded-2xl shadow-md relative overflow-hidden">
              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-300 uppercase tracking-wider">
                    ความมั่งคั่งสุทธิ (Net Worth)
                  </span>
                  <span className="text-[11px] bg-white/10 px-2 py-0.5 rounded-md text-slate-200">
                    สินทรัพย์ − หนี้สิน
                  </span>
                </div>
                <h3 className="text-2xl sm:text-3xl font-bold mt-1.5 tracking-tight">
                  {formatTHB(summaryStats.netWorth)}
                </h3>
                <p className="text-xs text-emerald-400 mt-2 font-medium">
                  อัตราส่วนหนี้สินต่อสินทรัพย์ (D/A): {summaryStats.debtToAssetRatio}%
                </p>
              </div>
              <i className="fa-solid fa-landmark absolute -right-3 -bottom-3 text-7xl text-white/5" />
            </div>

            {/* Net Annual Cashflow Card */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  กระแสเงินสดสุทธิต่อปี (Net Cashflow)
                </span>
                <span className="text-[11px] bg-slate-100 px-2 py-0.5 rounded-md text-slate-600">
                  รายได้ − ค่าใช้จ่ายจริง
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <h3
                  className={`text-2xl font-bold ${
                    summaryStats.netCashflow >= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {formatTHB(summaryStats.netCashflow)}
                </h3>
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded-md ${
                    summaryStats.netCashflow >= 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {summaryStats.netCashflow >= 0
                    ? `คงเหลือ ${summaryStats.savingsRate}% ของรายได้`
                    : 'รายจ่ายสูงกว่ารายได้'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1.5">
                เงินคงเหลือต่อปีสำหรับนำไปลงทุนเพิ่มหรือชำระหนี้
              </p>
            </div>
          </div>

          {/* Right 7 Cols: 4 Main Financial Pillars Cards */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Pillar 1: Assets */}
            <div
              onClick={() => setActiveModuleTab('assets')}
              className="cursor-pointer bg-white hover:border-blue-400 p-4 rounded-2xl border border-slate-200 shadow-sm transition group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg">
                  1. สินทรัพย์รวม (Assets)
                </span>
                <i className="fa-solid fa-arrow-up-right-from-square text-xs text-slate-300 group-hover:text-blue-500" />
              </div>
              <h4 className="text-xl sm:text-2xl font-bold text-slate-900 mt-2.5">
                {formatTHB(summaryStats.totalAssets)}
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                ลงทุน {summaryStats.marketPct}% • ประกันภัย {summaryStats.insPct}% (
                {summaryStats.assetCount} รายการ)
              </p>
            </div>

            {/* Pillar 2: Liabilities */}
            <div
              onClick={() => setActiveModuleTab('liabilities')}
              className="cursor-pointer bg-white hover:border-rose-400 p-4 rounded-2xl border border-slate-200 shadow-sm transition group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-lg">
                  2. หนี้สินรวม (Liabilities)
                </span>
                <i className="fa-solid fa-arrow-up-right-from-square text-xs text-slate-300 group-hover:text-rose-500" />
              </div>
              <h4 className="text-xl sm:text-2xl font-bold text-rose-600 mt-2.5">
                {formatTHB(summaryStats.totalDebts)}
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                จำนวน {summaryStats.debtCount} รายการภาระหนี้
              </p>
            </div>

            {/* Pillar 3: Annual Income */}
            <div
              onClick={() => setActiveModuleTab('income')}
              className="cursor-pointer bg-white hover:border-emerald-400 p-4 rounded-2xl border border-slate-200 shadow-sm transition group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                  3. รายได้ต่อปี (Annual Income)
                </span>
                <i className="fa-solid fa-arrow-up-right-from-square text-xs text-slate-300 group-hover:text-emerald-500" />
              </div>
              <h4 className="text-xl sm:text-2xl font-bold text-emerald-700 mt-2.5">
                {formatTHB(summaryStats.totalIncome)}
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                เฉลี่ยเดือนละ {formatTHB(summaryStats.totalIncome / 12)}
              </p>
            </div>

            {/* Pillar 4: Actual & Projected Expenses */}
            <div
              onClick={() => setActiveModuleTab('expenses')}
              className="cursor-pointer bg-white hover:border-amber-400 p-4 rounded-2xl border border-slate-200 shadow-sm transition group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg">
                  4. ค่าใช้จ่ายจริง &amp; ประมาณการ
                </span>
                <i className="fa-solid fa-arrow-up-right-from-square text-xs text-slate-300 group-hover:text-amber-500" />
              </div>
              <div className="mt-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-slate-500">จ่ายจริง/ปี:</span>
                  <span className="text-base font-bold text-slate-900">
                    {formatTHB(summaryStats.totalActualExp)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between mt-0.5">
                  <span className="text-xs text-slate-500">ประมาณการอนาคต:</span>
                  <span className="text-base font-bold text-amber-600">
                    {formatTHB(summaryStats.totalProjectedExp)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 4 MAIN MODULE NAVIGATION TABS */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-slate-200 bg-slate-50/70">
            {MODULE_TABS.map((tab) => {
              const isActive = activeModuleTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveModuleTab(tab.id)}
                  className={`py-3.5 px-4 text-xs sm:text-sm flex items-center justify-center gap-2 border-b-2 transition cursor-pointer ${
                    isActive
                      ? 'font-bold border-blue-600 text-blue-600 bg-white'
                      : 'font-medium border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <i className={`fa-solid ${tab.icon}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMemberModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-dashed border-indigo-300 transition cursor-pointer shrink-0"
            >
              <i className="fa-solid fa-user-plus text-xs" />
              <span>เพิ่ม/แก้ไขสมาชิก</span>
            </button>
          </div>

          {activeModuleTab === 'assets' && (
            <AssetsTab
              activeMemberId={activeMemberId}
              familyMembers={familyMembers}
              assets={assets}
              assetCategories={assetCategories}
              usdToThbRate={usdToThbRate}
              priceFlashKey={priceFlashKey}
              onAddAsset={() => {
                setEditingAsset(null);
                setAssetModalOpen(true);
              }}
              onEditAsset={(asset) => {
                setEditingAsset(asset);
                setAssetModalOpen(true);
              }}
              onDeleteAsset={handleDeleteAsset}
            />
          )}

          {activeModuleTab === 'liabilities' && (
            <LiabilitiesTab
              activeMemberId={activeMemberId}
              familyMembers={familyMembers}
              debts={debts}
              debtCategories={debtCategories}
              onAddDebt={() => {
                setEditingDebt(null);
                setDebtModalOpen(true);
              }}
              onEditDebt={(debt) => {
                setEditingDebt(debt);
                setDebtModalOpen(true);
              }}
              onDeleteDebt={handleDeleteDebt}
            />
          )}

          {activeModuleTab === 'income' && (
            <IncomeTab
              activeMemberId={activeMemberId}
              familyMembers={familyMembers}
              incomes={incomes}
              incomeCategories={incomeCategories}
              onAddIncome={() => {
                setEditingIncome(null);
                setIncomeModalOpen(true);
              }}
              onEditIncome={(inc) => {
                setEditingIncome(inc);
                setIncomeModalOpen(true);
              }}
              onDeleteIncome={handleDeleteIncome}
            />
          )}

          {activeModuleTab === 'expenses' && (
            <ExpensesProjectionTab
              activeMemberId={activeMemberId}
              familyMembers={familyMembers}
              actualExpenses={actualExpenses}
              actualExpenseCategories={actualExpenseCategories}
              expenseProjections={expenseProjections}
              onUpdateProjectionRate={handleUpdateProjectionRate}
              onAddActualExpense={() => {
                setEditingActualExp(null);
                setActualExpModalOpen(true);
              }}
              onEditActualExpense={(exp) => {
                setEditingActualExp(exp);
                setActualExpModalOpen(true);
              }}
              onDeleteActualExpense={handleDeleteActualExpense}
            />
          )}
        </div>
      </main>

      {/* MODALS */}
      <AssetModal
        isOpen={assetModalOpen}
        editingAsset={editingAsset}
        activeMemberId={activeMemberId}
        familyMembers={familyMembers}
        assetCategories={assetCategories}
        usdToThbRate={usdToThbRate}
        onClose={() => {
          setAssetModalOpen(false);
          setEditingAsset(null);
        }}
        onSave={handleSaveAsset}
        onNotify={showToast}
      />

      <DebtModal
        isOpen={debtModalOpen}
        editingDebt={editingDebt}
        activeMemberId={activeMemberId}
        familyMembers={familyMembers}
        debtCategories={debtCategories}
        onClose={() => {
          setDebtModalOpen(false);
          setEditingDebt(null);
        }}
        onSave={handleSaveDebt}
      />

      <IncomeModal
        isOpen={incomeModalOpen}
        editingIncome={editingIncome}
        activeMemberId={activeMemberId}
        familyMembers={familyMembers}
        incomeCategories={incomeCategories}
        onClose={() => {
          setIncomeModalOpen(false);
          setEditingIncome(null);
        }}
        onSave={handleSaveIncome}
      />

      <ActualExpenseModal
        isOpen={actualExpModalOpen}
        editingExpense={editingActualExp}
        activeMemberId={activeMemberId}
        familyMembers={familyMembers}
        actualExpenseCategories={actualExpenseCategories}
        onClose={() => {
          setActualExpModalOpen(false);
          setEditingActualExp(null);
        }}
        onSave={handleSaveActualExpense}
      />

      <AgeSettingsModal
        isOpen={ageModalOpen}
        familyMembers={familyMembers}
        onClose={() => setAgeModalOpen(false)}
        onSaveBirthDates={handleSaveMemberBirthDates}
      />

      <MemberManagerModal
        isOpen={memberModalOpen}
        familyMembers={familyMembers}
        assets={assets}
        debts={debts}
        incomes={incomes}
        actualExpenses={actualExpenses}
        onClose={() => setMemberModalOpen(false)}
        onSaveMember={handleSaveMember}
        onDeleteMember={handleDeleteMember}
      />

      <CategoryManagerModal
        isOpen={categoryModalOpen}
        assetCategories={assetCategories}
        debtCategories={debtCategories}
        incomeCategories={incomeCategories}
        actualExpenseCategories={actualExpenseCategories}
        assets={assets}
        debts={debts}
        incomes={incomes}
        actualExpenses={actualExpenses}
        onClose={() => setCategoryModalOpen(false)}
        onAddCategory={handleAddCategory}
        onDeleteCategory={handleDeleteCategory}
      />

      <GoogleSheetsSyncModal
        isOpen={syncModalOpen}
        syncStatus={syncStatus}
        sheetsMode={sheetsMode}
        lastSyncedAt={lastSyncedAt}
        syncError={syncError}
        onClose={() => setSyncModalOpen(false)}
        onSyncNow={() => persistSnapshotToGoogleSheets(currentSnapshot, true)}
        onReloadFromSheets={handleReloadFromSheets}
        onExportJson={handleExportJson}
      />
    </div>
  );
}
