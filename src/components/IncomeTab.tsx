'use client';

import React, { useMemo } from 'react';
import {
  FamilyMember,
  IncomeItem,
  MemberId,
  SimpleCategory,
} from '@/types/finance';
import { formatCompactTHB, formatTHB } from '@/utils/calculations';

interface IncomeTabProps {
  activeMemberId: MemberId;
  familyMembers: FamilyMember[];
  incomes: IncomeItem[];
  incomeCategories: SimpleCategory[];
  onAddIncome: () => void;
  onEditIncome: (income: IncomeItem) => void;
  onDeleteIncome: (id: number) => void;
}

export default function IncomeTab({
  activeMemberId,
  familyMembers,
  incomes,
  incomeCategories,
  onAddIncome,
  onEditIncome,
  onDeleteIncome,
}: IncomeTabProps) {
  const individualMembers = useMemo(
    () => familyMembers.filter((m) => m.id !== 'ALL'),
    [familyMembers]
  );

  const familyTotalIncome = useMemo(
    () => incomes.reduce((s, i) => s + (Number(i.annualAmount) || 0), 0),
    [incomes]
  );

  const visibleIncomes = useMemo(() => {
    return activeMemberId === 'ALL'
      ? incomes
      : incomes.filter((i) => i.memberId === activeMemberId);
  }, [activeMemberId, incomes]);

  return (
    <div className="p-5 sm:p-6 space-y-6">
      {/* Header & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">
            โครงสร้างรายได้รายบุคคล ต่อปี (Annual Income)
          </h3>
          <p className="text-xs text-slate-500">
            บันทึกและเปรียบเทียบรายได้ต่อปีของสมาชิกแต่ละคนในครอบครัว
          </p>
        </div>
        <button
          type="button"
          onClick={onAddIncome}
          className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-medium shadow-sm transition self-start sm:self-auto cursor-pointer"
        >
          <i className="fa-solid fa-plus" />
          <span>เพิ่มรายการรายได้</span>
        </button>
      </div>

      {/* Member Income Comparison Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {individualMembers.map((m) => {
          const mSum = incomes
            .filter((i) => i.memberId === m.id)
            .reduce((s, i) => s + (Number(i.annualAmount) || 0), 0);
          const pct =
            familyTotalIncome > 0 ? ((mSum / familyTotalIncome) * 100).toFixed(1) : '0';
          const isSelected = activeMemberId === m.id;

          return (
            <div
              key={m.id}
              className={`p-3.5 rounded-xl border transition ${
                isSelected
                  ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                  : 'bg-emerald-50/40 border-emerald-200/80'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-800 truncate">
                  {m.name} ({m.role})
                </span>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded shrink-0">
                  {pct}%
                </span>
              </div>
              <p className="text-base font-bold text-emerald-700 mt-1.5">{formatTHB(mSum)}</p>
              <span className="text-[11px] text-slate-500">
                เฉลี่ย {formatCompactTHB(mSum / 12)} / เดือน
              </span>
            </div>
          );
        })}
      </div>

      {/* Income Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
              <th className="py-3 px-4">สมาชิก</th>
              <th className="py-3 px-4">หมวดหมู่รายได้</th>
              <th className="py-3 px-4">แหล่งที่มา / รายละเอียด</th>
              <th className="py-3 px-4 text-right">เฉลี่ยต่อเดือน (THB)</th>
              <th className="py-3 px-4 text-right">รายได้รวมต่อปี (THB)</th>
              <th className="py-3 px-4 text-center">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {visibleIncomes.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400">
                  ยังไม่มีรายการรายได้ของสมาชิกท่านนี้
                </td>
              </tr>
            ) : (
              visibleIncomes.map((inc) => {
                const member = familyMembers.find((m) => m.id === inc.memberId) ?? {
                  name: '-',
                  color: 'bg-slate-500',
                };
                const cat = incomeCategories.find((c) => c.id === inc.categoryId) ?? {
                  name: 'รายได้อื่นๆ',
                };

                return (
                  <tr key={inc.id} className="hover:bg-slate-50/80 transition">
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
                      <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700">
                        {cat.name}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{inc.source}</td>
                    <td className="py-3 px-4 text-right text-slate-500 whitespace-nowrap">
                      {formatTHB(inc.annualAmount / 12)}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-emerald-700 whitespace-nowrap">
                      {formatTHB(inc.annualAmount)}
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onEditIncome(inc)}
                        aria-label={`แก้ไข ${inc.source}`}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"
                      >
                        <i className="fa-solid fa-pen-to-square" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteIncome(inc.id)}
                        aria-label={`ลบ ${inc.source}`}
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
