'use client';

import React, { useMemo, useState } from 'react';
import {
  DebtCategory,
  DebtItem,
  FamilyMember,
  MemberId,
} from '@/types/finance';
import { formatTHB } from '@/utils/calculations';

interface LiabilitiesTabProps {
  activeMemberId: MemberId;
  familyMembers: FamilyMember[];
  debts: DebtItem[];
  debtCategories: DebtCategory[];
  onAddDebt: () => void;
  onEditDebt: (debt: DebtItem) => void;
  onDeleteDebt: (id: number) => void;
}

export default function LiabilitiesTab({
  activeMemberId,
  familyMembers,
  debts,
  debtCategories,
  onAddDebt,
  onEditDebt,
  onDeleteDebt,
}: LiabilitiesTabProps) {
  const [filterCat, setFilterCat] = useState<string>('ALL');

  const effectiveFilterCat = useMemo(() => {
    if (filterCat === 'ALL') return 'ALL';
    return debtCategories.some((c) => c.id === filterCat) ? filterCat : 'ALL';
  }, [filterCat, debtCategories]);

  const memberDebts = useMemo(() => {
    return activeMemberId === 'ALL'
      ? debts
      : debts.filter((d) => d.memberId === activeMemberId);
  }, [activeMemberId, debts]);

  const filteredDebts = useMemo(() => {
    return effectiveFilterCat === 'ALL'
      ? memberDebts
      : memberDebts.filter((d) => d.categoryId === effectiveFilterCat);
  }, [effectiveFilterCat, memberDebts]);

  const toggleDebtCatFilter = (catId: string) => {
    setFilterCat((prev) => (prev === catId ? 'ALL' : catId));
  };

  return (
    <div className="p-5 sm:p-6 space-y-6">
      {/* Header & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">รายการหนี้สินและภาระผูกพัน (Liabilities)</h3>
          <p className="text-xs text-slate-500">
            ครอบคลุมหนี้สินกรมธรรม์ (แยกตามกรมธรรม์), หนี้สินบัตรเครดิต, หนี้สินเช่าซื้อรถยนต์ และหมวดหมู่เพิ่มเติม
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={effectiveFilterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="bg-slate-50 border border-slate-300 text-slate-700 text-xs sm:text-sm rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            <option value="ALL">ทุกหมวดหมู่หนี้สิน ({debtCategories.length})</option>
            {debtCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onAddDebt}
            className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-medium shadow-sm transition cursor-pointer"
          >
            <i className="fa-solid fa-plus" />
            <span>เพิ่มรายการหนี้สิน</span>
          </button>
        </div>
      </div>

      {/* Liability Category Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {debtCategories.map((cat) => {
          const items = memberDebts.filter((d) => d.categoryId === cat.id);
          const sum = items.reduce((s, d) => s + (Number(d.balance) || 0), 0);
          const isSel = effectiveFilterCat === cat.id;

          return (
            <div
              key={cat.id}
              onClick={() => toggleDebtCatFilter(cat.id)}
              className={`cursor-pointer p-4 rounded-xl border transition-all ${
                isSel
                  ? 'bg-rose-50 border-rose-500 ring-1 ring-rose-500'
                  : 'bg-rose-50/40 border-rose-200/70 hover:bg-rose-50/70'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">{cat.name}</span>
                <i className={`fa-solid ${cat.icon || 'fa-file-invoice-dollar'} text-rose-500`} />
              </div>
              <p className="text-lg font-bold text-rose-600 mt-1.5">{formatTHB(sum)}</p>
              <span className="text-[11px] text-slate-500">จำนวน {items.length} รายการ</span>
            </div>
          );
        })}
      </div>

      {/* Liabilities Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
              <th className="py-3 px-4">ผู้ถือภาระหนี้</th>
              <th className="py-3 px-4">หมวดหมู่หนี้สิน</th>
              <th className="py-3 px-4">รายละเอียด / เลขที่กรมธรรม์ / รุ่นรถ</th>
              <th className="py-3 px-4 text-right">ดอกเบี้ย / ผ่อนต่อเดือน</th>
              <th className="py-3 px-4 text-right">ยอดหนี้คงเหลือ (THB)</th>
              <th className="py-3 px-4 text-center">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filteredDebts.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400">
                  ไม่มีรายการหนี้สินในหมวดหมู่นี้
                </td>
              </tr>
            ) : (
              filteredDebts.map((d) => {
                const member = familyMembers.find((m) => m.id === d.memberId) ?? {
                  name: '-',
                  role: '',
                  color: 'bg-slate-500',
                };
                const cat = debtCategories.find((c) => c.id === d.categoryId) ?? {
                  name: 'หนี้สินอื่นๆ',
                };

                return (
                  <tr key={d.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-6 h-6 rounded-full ${member.color} text-white text-[10px] flex items-center justify-center font-bold`}
                        >
                          {member.name.charAt(0)}
                        </span>
                        <span className="font-medium text-slate-800">{member.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700">
                        {cat.name}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{d.name}</td>
                    <td className="py-3 px-4 text-right text-xs text-slate-500">
                      {d.note || '-'}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-rose-600 whitespace-nowrap">
                      {formatTHB(d.balance)}
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onEditDebt(d)}
                        aria-label={`แก้ไข ${d.name}`}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"
                      >
                        <i className="fa-solid fa-pen-to-square" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteDebt(d.id)}
                        aria-label={`ลบ ${d.name}`}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                      >
                        <i className="fa-solid fa-trash-can" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
