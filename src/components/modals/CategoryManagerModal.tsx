'use client';

import React, { useState } from 'react';
import {
  ActualExpenseItem,
  AssetCategory,
  AssetCategoryType,
  AssetItem,
  DebtCategory,
  DebtItem,
  IncomeItem,
  ModuleTab,
  SimpleCategory,
} from '@/types/finance';

interface CategoryManagerModalProps {
  isOpen: boolean;
  assetCategories: AssetCategory[];
  debtCategories: DebtCategory[];
  incomeCategories: SimpleCategory[];
  actualExpenseCategories: SimpleCategory[];
  assets: AssetItem[];
  debts: DebtItem[];
  incomes: IncomeItem[];
  actualExpenses: ActualExpenseItem[];
  onClose: () => void;
  onAddCategory: (domain: ModuleTab, name: string, assetType: AssetCategoryType) => void;
  onDeleteCategory: (domain: ModuleTab, categoryId: string) => void;
}

const DOMAIN_TABS: { id: ModuleTab; label: string }[] = [
  { id: 'assets', label: '1. สินทรัพย์' },
  { id: 'liabilities', label: '2. หนี้สิน' },
  { id: 'income', label: '3. รายได้' },
  { id: 'expenses', label: '4. ค่าใช้จ่าย' },
];

export default function CategoryManagerModal({
  isOpen,
  assetCategories,
  debtCategories,
  incomeCategories,
  actualExpenseCategories,
  assets,
  debts,
  incomes,
  actualExpenses,
  onClose,
  onAddCategory,
  onDeleteCategory,
}: CategoryManagerModalProps) {
  const [domain, setDomain] = useState<ModuleTab>('assets');
  const [newName, setNewName] = useState<string>('');
  const [newAssetType, setNewAssetType] = useState<AssetCategoryType>('market');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAddCategory(domain, trimmed, newAssetType);
    setNewName('');
  };

  const renderList = () => {
    if (domain === 'assets') {
      return assetCategories.map((c) => {
        const count = assets.filter((x) => x.categoryId === c.id).length;
        return (
          <div
            key={c.id}
            className="flex items-center justify-between px-4 py-2.5 bg-white hover:bg-slate-50"
          >
            <div>
              <p className="text-sm font-semibold text-slate-800">{c.name}</p>
              <span className="text-xs text-slate-400">
                {c.type === 'market' ? 'Unit × Price • ' : 'ยอดเงินตรง • '}
                ใช้งานอยู่ {count} รายการ
              </span>
            </div>
            <button
              type="button"
              onClick={() => onDeleteCategory('assets', c.id)}
              className="text-xs px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
            >
              ลบ
            </button>
          </div>
        );
      });
    }

    if (domain === 'liabilities') {
      return debtCategories.map((c) => {
        const count = debts.filter((x) => x.categoryId === c.id).length;
        return (
          <div
            key={c.id}
            className="flex items-center justify-between px-4 py-2.5 bg-white hover:bg-slate-50"
          >
            <div>
              <p className="text-sm font-semibold text-slate-800">{c.name}</p>
              <span className="text-xs text-slate-400">ใช้งานอยู่ {count} รายการ</span>
            </div>
            <button
              type="button"
              onClick={() => onDeleteCategory('liabilities', c.id)}
              className="text-xs px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
            >
              ลบ
            </button>
          </div>
        );
      });
    }

    if (domain === 'income') {
      return incomeCategories.map((c) => {
        const count = incomes.filter((x) => x.categoryId === c.id).length;
        return (
          <div
            key={c.id}
            className="flex items-center justify-between px-4 py-2.5 bg-white hover:bg-slate-50"
          >
            <div>
              <p className="text-sm font-semibold text-slate-800">{c.name}</p>
              <span className="text-xs text-slate-400">ใช้งานอยู่ {count} รายการ</span>
            </div>
            <button
              type="button"
              onClick={() => onDeleteCategory('income', c.id)}
              className="text-xs px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
            >
              ลบ
            </button>
          </div>
        );
      });
    }

    return actualExpenseCategories.map((c) => {
      const count = actualExpenses.filter((x) => x.categoryId === c.id).length;
      return (
        <div
          key={c.id}
          className="flex items-center justify-between px-4 py-2.5 bg-white hover:bg-slate-50"
        >
          <div>
            <p className="text-sm font-semibold text-slate-800">{c.name}</p>
            <span className="text-xs text-slate-400">ใช้งานอยู่ {count} รายการ</span>
          </div>
          <button
            type="button"
            onClick={() => onDeleteCategory('expenses', c.id)}
            className="text-xs px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
          >
            ลบ
          </button>
        </div>
      );
    });
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
          <div>
            <h3 className="font-bold text-slate-800 text-lg">เพิ่ม-ลดหมวดหมู่ในระบบ</h3>
            <p className="text-xs text-slate-500">
              จัดการหมวดหมู่ย่อยสำหรับ สินทรัพย์, หนี้สิน, รายได้ และค่าใช้จ่ายจริง
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
          >
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Domain Selector */}
          <div className="grid grid-cols-4 gap-1.5 bg-slate-100 p-1 rounded-xl">
            {DOMAIN_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDomain(t.id)}
                className={`py-1.5 rounded-lg text-xs transition cursor-pointer ${
                  domain === t.id
                    ? 'font-bold bg-white text-blue-600 shadow-sm'
                    : 'font-medium text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Add Category Form */}
          <form
            onSubmit={handleSubmit}
            className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="ชื่อหมวดหมู่ใหม่..."
              className="flex-1 bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {domain === 'assets' && (
              <select
                value={newAssetType}
                onChange={(e) => setNewAssetType(e.target.value as AssetCategoryType)}
                className="bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs"
              >
                <option value="market">Unit × ราคาล่าสุด</option>
                <option value="fixed">กรอกยอดเงินตรง</option>
              </select>
            )}
            <button
              type="submit"
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-xl shrink-0 cursor-pointer"
            >
              <i className="fa-solid fa-plus mr-1" />
              เพิ่มหมวดหมู่
            </button>
          </form>

          {/* Category List */}
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {renderList()}
          </div>
        </div>
      </div>
    </div>
  );
}
