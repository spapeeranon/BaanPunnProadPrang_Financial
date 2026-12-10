'use client';

import React, { useEffect, useState } from 'react';
import {
  ConcreteMemberId,
  DebtCategory,
  DebtItem,
  FamilyMember,
  MemberId,
} from '@/types/finance';

interface DebtModalProps {
  isOpen: boolean;
  editingDebt: DebtItem | null;
  activeMemberId: MemberId;
  familyMembers: FamilyMember[];
  debtCategories: DebtCategory[];
  onClose: () => void;
  onSave: (debt: DebtItem, isEdit: boolean) => void;
}

export default function DebtModal({
  isOpen,
  editingDebt,
  activeMemberId,
  familyMembers,
  debtCategories,
  onClose,
  onSave,
}: DebtModalProps) {
  const membersOnly = familyMembers.filter((m) => m.id !== 'ALL');

  const [memberId, setMemberId] = useState<ConcreteMemberId>('sarayut');
  const [categoryId, setCategoryId] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [balance, setBalance] = useState<string>('');
  const [note, setNote] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingDebt) {
      setMemberId(editingDebt.memberId);
      setCategoryId(editingDebt.categoryId);
      setName(editingDebt.name);
      setBalance(String(editingDebt.balance));
      setNote(editingDebt.note);
    } else {
      const initMember = (
        activeMemberId !== 'ALL' ? activeMemberId : membersOnly[0]?.id || 'sarayut'
      ) as ConcreteMemberId;
      setMemberId(initMember);
      setCategoryId(debtCategories[0]?.id || '');
      setName('');
      setBalance('');
      setNote('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingDebt]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(
      {
        id: editingDebt ? editingDebt.id : Date.now(),
        memberId,
        categoryId,
        name: name.trim(),
        balance: parseFloat(balance) || 0,
        note: note.trim(),
      },
      Boolean(editingDebt)
    );
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-rose-50/60">
          <h3 className="font-bold text-slate-800 text-lg">
            {editingDebt ? 'แก้ไขรายการหนี้สิน' : 'เพิ่มรายการหนี้สิน'}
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ผู้ถือภาระหนี้ *
              </label>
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
                หมวดหมู่หนี้สิน *
              </label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm"
              >
                {debtCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              รายละเอียด (เช่น เลขที่กรมธรรม์ / ชื่อบัตร / รุ่นรถยนต์) *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="เช่น กู้กรมธรรม์ AIA #884920, บัตรเครดิต KBank, เช่าซื้อรถ SUV"
              className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ยอดหนี้คงเหลือ (บาท) *
              </label>
              <input
                type="number"
                required
                step="any"
                min="0"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                placeholder="0.00"
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ข้อมูลดอกเบี้ย / ค่างวดต่อเดือน
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="เช่น ดอกเบี้ย 6% ต่อปี หรือ 18,500 บ./เดือน"
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm"
              />
            </div>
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
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium cursor-pointer"
            >
              บันทึกหนี้สิน
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
