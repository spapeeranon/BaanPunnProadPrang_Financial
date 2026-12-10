'use client';

import React, { useEffect, useState } from 'react';
import {
  AssetCategory,
  AssetItem,
  ConcreteMemberId,
  CurrencyCode,
  FamilyMember,
  MemberId,
} from '@/types/finance';
import { formatTHB } from '@/utils/calculations';

interface AssetModalProps {
  isOpen: boolean;
  editingAsset: AssetItem | null;
  activeMemberId: MemberId;
  familyMembers: FamilyMember[];
  assetCategories: AssetCategory[];
  usdToThbRate: number;
  onClose: () => void;
  onSave: (asset: AssetItem, isEdit: boolean) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export default function AssetModal({
  isOpen,
  editingAsset,
  activeMemberId,
  familyMembers,
  assetCategories,
  usdToThbRate,
  onClose,
  onSave,
  onNotify,
}: AssetModalProps) {
  const membersOnly = familyMembers.filter((m) => m.id !== 'ALL');
  const defaultMemberId = (
    activeMemberId !== 'ALL' ? activeMemberId : membersOnly[0]?.id || 'sarayut'
  ) as ConcreteMemberId;
  const defaultCat = assetCategories[0];

  const [memberId, setMemberId] = useState<ConcreteMemberId>(defaultMemberId);
  const [categoryId, setCategoryId] = useState<string>(defaultCat?.id || '');
  const [symbol, setSymbol] = useState<string>('');
  const [ticker, setTicker] = useState<string>('');
  const [units, setUnits] = useState<string>('');
  const [price, setPrice] = useState<string>('');
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCat?.defaultCurrency || 'THB');
  const [fixedAmount, setFixedAmount] = useState<string>('');
  const [priceSource, setPriceSource] = useState<string | undefined>(undefined);
  const [isFetchingPrice, setIsFetchingPrice] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingAsset) {
      setMemberId(editingAsset.memberId);
      setCategoryId(editingAsset.categoryId);
      setSymbol(editingAsset.symbol);
      setTicker(editingAsset.ticker || '');
      setUnits(editingAsset.units ? String(editingAsset.units) : '');
      setPrice(editingAsset.price ? String(editingAsset.price) : '');
      setCurrency(editingAsset.currency);
      setFixedAmount(editingAsset.fixedAmount ? String(editingAsset.fixedAmount) : '');
      setPriceSource(editingAsset.priceSource);
    } else {
      const initMember = (
        activeMemberId !== 'ALL' ? activeMemberId : membersOnly[0]?.id || 'sarayut'
      ) as ConcreteMemberId;
      const firstCat = assetCategories[0];
      setMemberId(initMember);
      setCategoryId(firstCat?.id || '');
      setSymbol('');
      setTicker('');
      setUnits('');
      setPrice('');
      setCurrency(firstCat?.defaultCurrency || 'THB');
      setFixedAmount('');
      setPriceSource(undefined);
    }
    setIsFetchingPrice(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingAsset]);

  if (!isOpen) return null;

  const selectedCat = assetCategories.find((c) => c.id === categoryId);
  const isMarket = selectedCat?.type === 'market';

  const tickerPlaceholder =
    categoryId === 'thai_stock'
      ? 'เช่น PTT.BK, BDMS.BK, AOT.BK'
      : categoryId === 'us_stock'
        ? 'เช่น MSTR, NVDA, AAPL, VOO'
        : categoryId === 'btc' || categoryId === 'other_crypto'
          ? 'เช่น BTC, ETH, SOL, XRP'
          : 'เช่น SCBRMNDQ, K-CHANGE-SSF, SCBS&P500';

  const calculatedTotalThb = isMarket
    ? (parseFloat(units) || 0) * (parseFloat(price) || 0) * (currency === 'USD' ? usdToThbRate : 1)
    : parseFloat(fixedAmount) || 0;

  const handleCategoryChange = (nextCatId: string) => {
    setCategoryId(nextCatId);
    const nextCat = assetCategories.find((c) => c.id === nextCatId);
    if (nextCat?.type === 'market' && !editingAsset) {
      setCurrency(nextCat.defaultCurrency || 'THB');
    }
  };

  const handleFetchLiveSinglePrice = async () => {
    if (isFetchingPrice) return;
    const querySymbol = ticker.trim() || symbol.trim();
    if (!querySymbol) {
      onNotify('กรุณากรอกชื่อสินทรัพย์หรือรหัส Ticker ก่อนดึงราคา', true);
      return;
    }

    setIsFetchingPrice(true);
    try {
      const res = await fetch('/api/market-prices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          includeExchangeRate: false,
          items: [
            {
              symbol: symbol.trim() || querySymbol,
              ticker: ticker.trim() || undefined,
              categoryId,
              currency,
            },
          ],
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'ดึงราคาล่าสุดไม่สำเร็จ');
      }

      const item = data?.results?.[0];
      if (item && typeof item.price === 'number' && item.price > 0) {
        setPrice(String(item.price));
        if (item.currency === 'THB' || item.currency === 'USD') {
          setCurrency(item.currency);
        }
        if (item.resolvedTicker && !ticker.trim()) {
          setTicker(item.resolvedTicker);
        }
        setPriceSource(item.source);
        onNotify(
          `ดึงราคาล่าสุด ${item.resolvedTicker}: ${item.price.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 4,
          })} ${item.currency} (${item.source})`
        );
      } else {
        onNotify(item?.error || `ไม่พบข้อมูลราคาสำหรับ "${querySymbol}"`, true);
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อแหล่งข้อมูลราคา',
        true
      );
    } finally {
      setIsFetchingPrice(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: AssetItem = {
      id: editingAsset ? editingAsset.id : Date.now(),
      memberId,
      categoryId,
      symbol: symbol.trim(),
      ticker: isMarket && ticker.trim() ? ticker.trim() : undefined,
      units: isMarket ? parseFloat(units) || 0 : 0,
      price: isMarket ? parseFloat(price) || 0 : 0,
      currency: isMarket ? currency : 'THB',
      fixedAmount: isMarket ? 0 : parseFloat(fixedAmount) || 0,
      priceSource: isMarket ? priceSource : undefined,
      priceUpdatedAt: isMarket && priceSource ? new Date().toISOString() : undefined,
    };
    onSave(payload, Boolean(editingAsset));
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
          <h3 className="font-bold text-slate-800 text-lg">
            {editingAsset ? 'แก้ไขรายการสินทรัพย์' : 'เพิ่มรายการสินทรัพย์'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
          >
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">สมาชิก *</label>
              <select
                required
                value={memberId}
                onChange={(e) => setMemberId(e.target.value as ConcreteMemberId)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm"
              >
                {membersOnly.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                หมวดหมู่สินทรัพย์ *
              </label>
              <select
                required
                value={categoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm"
              >
                {assetCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              ชื่อสินทรัพย์ / Ticker Symbol *
            </label>
            <input
              type="text"
              required
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              placeholder="เช่น PTT, NVDA, BTC, SCBRM2, ประกันสุขภาพ AIA"
              className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
            />
          </div>

          {isMarket ? (
            <div className="space-y-3 bg-blue-50/60 p-4 rounded-xl border border-blue-100">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  รหัสอ้างอิงดึงราคาอัตโนมัติ (Ticker / รหัสกองทุน)
                </label>
                <input
                  type="text"
                  value={ticker}
                  onChange={(e) => setTicker(e.target.value)}
                  placeholder={tickerPlaceholder}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    จำนวนหน่วย (Units) *
                  </label>
                  <input
                    type="number"
                    required
                    step="any"
                    min="0"
                    value={units}
                    onChange={(e) => setUnits(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    สกุลเงินราคา
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  >
                    <option value="THB">THB (บาท)</option>
                    <option value="USD">USD (ดอลลาร์)</option>
                  </select>
                </div>
              </div>
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    ราคาล่าสุดต่อหน่วย *
                  </label>
                  <button
                    type="button"
                    disabled={isFetchingPrice}
                    onClick={handleFetchLiveSinglePrice}
                    className="text-xs text-blue-600 hover:underline font-medium cursor-pointer disabled:opacity-50"
                  >
                    <i
                      className={`fa-solid ${
                        isFetchingPrice ? 'fa-spinner fa-spin' : 'fa-bolt'
                      } mr-1`}
                    />
                    {isFetchingPrice ? 'กำลังดึงราคาจริง...' : 'ดึงราคาตลาดจริง'}
                  </button>
                </div>
                <input
                  type="number"
                  required
                  step="any"
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
                {priceSource && (
                  <p className="text-[11px] text-emerald-700 mt-1">
                    <i className="fa-solid fa-circle-check mr-1" />
                    แหล่งข้อมูลล่าสุด: {priceSource}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3 bg-purple-50/60 p-4 rounded-xl border border-purple-100">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ยอดเงิน / มูลค่ากรมธรรม์สะสม (บาท) *
                </label>
                <input
                  type="number"
                  required
                  step="any"
                  min="0"
                  value={fixedAmount}
                  onChange={(e) => setFixedAmount(e.target.value)}
                  placeholder="เช่น 250000"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          <div className="bg-slate-900 text-white p-3 rounded-xl flex items-center justify-between">
            <span className="text-xs text-slate-300">มูลค่ารวมสุทธิ (THB):</span>
            <span className="text-base font-bold text-emerald-400">
              {formatTHB(calculatedTotalThb)}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer"
            >
              บันทึกสินทรัพย์
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
