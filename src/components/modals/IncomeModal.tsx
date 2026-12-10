'use client';

import React, { useEffect, useState } from 'react';
import {
  ConcreteMemberId,
  FamilyMember,
  IncomeItem,
  MemberId,
  SimpleCategory,
} from '@/types/finance';

interface IncomeModalProps {
  isOpen: boolean;
  editingIncome: IncomeItem | null;
  activeMemberId: MemberId;
  familyMembers: FamilyMember[];
  incomeCategories: SimpleCategory[];
  onClose: () => void;
  onSave: (income: IncomeItem, isEdit: boolean) => void;
}

export default function IncomeModal({
  isOpen,
  editingIncome,
  activeMemberId,
  familyMembers,
  incomeCategories,
  onClose,
  onSave,
}: IncomeModalProps) {
  const membersOnly = familyMembers.filter((m) => m.id !== 'ALL');

  const [memberId, setMemberId] = useState<ConcreteMemberId>('sarayut');
  const [categoryId, setCategoryId] = useState<string>('');
  const [source, setSource] = useState<string>('');
  const [annualAmount, setAnnualAmount] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingIncome) {
      setMemberId(editingIncome.memberId);
      setCategoryId(editingIncome.categoryId);
      setSource(editingIncome.source);
      setAnnualAmount(String(editingIncome.annualAmount));
    } else {
      const initMember = (
        activeMemberId !== 'ALL' ? activeMemberId : membersOnly[0]?.id || 'sarayut'
      ) as ConcreteMemberId;
      setMemberId(initMember);
      setCategoryId(incomeCategories[0]?.id || '');
      setSource('');
      setAnnualAmount('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingIncome]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(
      {
        id: editingIncome ? editingIncome.id : Date.now(),
        memberId,
        categoryId,
        source: source.trim(),
        annualAmount: parseFloat(annualAmount) || 0,
      },
      Boolean(editingIncome)
    );
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-emerald-50/60">
          <h3 className="font-bold text-slate-800 text-lg">
            {editingIncome ? 'แก้ไขรายการรายได้' : 'เพิ่มรายการรายได้ต่อปี'}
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
                หมวดหมู่รายได้ *
              </label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm"
              >
                {incomeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              รายละเอียดแหล่งที่มาของรายได้ *
            </label>
            <input
              type="text"
              required
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="เช่น เงินเดือนประจำ + โบนัส, เงินปันผลหุ้น, ค่าเช่าคอนโด"
              className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              ยอดรายได้รวมต่อปี (บาท/ปี) *
            </label>
            <input
              type="number"
              required
              step="any"
              min="0"
              value={annualAmount}
              onChange={(e) => setAnnualAmount(e.target.value)}
              placeholder="เช่น 1200000"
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
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
            >
              บันทึกรายได้
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
