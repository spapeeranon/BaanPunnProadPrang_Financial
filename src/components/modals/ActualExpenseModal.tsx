'use client';

import React, { useEffect, useState } from 'react';
import {
  ActualExpenseItem,
  ConcreteMemberId,
  FamilyMember,
  MemberId,
  SimpleCategory,
} from '@/types/finance';

interface ActualExpenseModalProps {
  isOpen: boolean;
  editingExpense: ActualExpenseItem | null;
  activeMemberId: MemberId;
  familyMembers: FamilyMember[];
  actualExpenseCategories: SimpleCategory[];
  onClose: () => void;
  onSave: (expense: ActualExpenseItem, isEdit: boolean) => void;
}

export default function ActualExpenseModal({
  isOpen,
  editingExpense,
  activeMemberId,
  familyMembers,
  actualExpenseCategories,
  onClose,
  onSave,
}: ActualExpenseModalProps) {
  const membersOnly = familyMembers.filter((m) => m.id !== 'ALL');

  const [memberId, setMemberId] = useState<ConcreteMemberId>('sarayut');
  const [categoryId, setCategoryId] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [annualAmount, setAnnualAmount] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingExpense) {
      setMemberId(editingExpense.memberId);
      setCategoryId(editingExpense.categoryId);
      setName(editingExpense.name);
      setAnnualAmount(String(editingExpense.annualAmount));
    } else {
      const initMember = (
        activeMemberId !== 'ALL' ? activeMemberId : membersOnly[0]?.id || 'sarayut'
      ) as ConcreteMemberId;
      setMemberId(initMember);
      setCategoryId(actualExpenseCategories[0]?.id || '');
      setName('');
      setAnnualAmount('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingExpense]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(
      {
        id: editingExpense ? editingExpense.id : Date.now(),
        memberId,
        categoryId,
        name: name.trim(),
        annualAmount: parseFloat(annualAmount) || 0,
      },
      Boolean(editingExpense)
    );
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-100">
          <h3 className="font-bold text-slate-800 text-lg">
            {editingExpense ? 'แก้ไขรายการค่าใช้จ่ายจริง' : 'เพิ่มรายการค่าใช้จ่ายจริง'}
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
                หมวดหมู่ค่าใช้จ่าย *
              </label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm"
              >
                {actualExpenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              รายการค่าใช้จ่าย *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น ค่าใช้จ่ายส่วนตัวและบ้าน, ค่าเทอมปีปัจจุบัน, เบี้ยประกันรายปี"
              className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              ยอดค่าใช้จ่ายจริงต่อปี (บาท/ปี) *
            </label>
            <input
              type="number"
              required
              step="any"
              min="0"
              value={annualAmount}
              onChange={(e) => setAnnualAmount(e.target.value)}
              placeholder="เช่น 360000"
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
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
              className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-medium cursor-pointer"
            >
              บันทึกค่าใช้จ่าย
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
