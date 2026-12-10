'use client';

import React, { useMemo } from 'react';
import {
  ActualExpenseItem,
  ConcreteMemberId,
  ExpenseProjectionsMap,
  FamilyMember,
  MemberExpenseProjectionRate,
  MemberId,
  SimpleCategory,
} from '@/types/finance';
import {
  calculateMemberProjection,
  formatCompactTHB,
  formatTHB,
  getMemberAge,
} from '@/utils/calculations';

interface ExpensesProjectionTabProps {
  activeMemberId: MemberId;
  familyMembers: FamilyMember[];
  actualExpenses: ActualExpenseItem[];
  actualExpenseCategories: SimpleCategory[];
  expenseProjections: ExpenseProjectionsMap;
  onUpdateProjectionRate: (
    memberId: ConcreteMemberId,
    field: keyof MemberExpenseProjectionRate,
    value: number,
    notify?: boolean
  ) => void;
  onAddActualExpense: () => void;
  onEditActualExpense: (expense: ActualExpenseItem) => void;
  onDeleteActualExpense: (id: number) => void;
}

export default function ExpensesProjectionTab({
  activeMemberId,
  familyMembers,
  actualExpenses,
  actualExpenseCategories,
  expenseProjections,
  onUpdateProjectionRate,
  onAddActualExpense,
  onEditActualExpense,
  onDeleteActualExpense,
}: ExpensesProjectionTabProps) {
  const allParents = useMemo(
    () => familyMembers.filter((m) => m.group === 'parent'),
    [familyMembers]
  );

  const allChildren = useMemo(
    () => familyMembers.filter((m) => m.group === 'child'),
    [familyMembers]
  );

  const visibleParents = useMemo(() => {
    return activeMemberId === 'ALL'
      ? allParents
      : allParents.filter((p) => p.id === activeMemberId);
  }, [activeMemberId, allParents]);

  const visibleChildren = useMemo(() => {
    return activeMemberId === 'ALL'
      ? allChildren
      : allChildren.filter((c) => c.id === activeMemberId);
  }, [activeMemberId, allChildren]);

  const allTargets = useMemo(() => {
    return activeMemberId === 'ALL'
      ? familyMembers.filter((m) => m.id !== 'ALL')
      : familyMembers.filter((m) => m.id === activeMemberId);
  }, [activeMemberId, familyMembers]);

  const grandProjectedSum = useMemo(() => {
    return allTargets.reduce(
      (sum, m) => sum + calculateMemberProjection(m, expenseProjections).grandTotal,
      0
    );
  }, [allTargets, expenseProjections]);

  const visibleActualExpenses = useMemo(() => {
    return activeMemberId === 'ALL'
      ? actualExpenses
      : actualExpenses.filter((e) => e.memberId === activeMemberId);
  }, [activeMemberId, actualExpenses]);

  const parentNamesText = allParents.map((p) => p.name).join(', ') || '-';
  const childNamesText = allChildren.map((c) => c.name).join(', ') || '-';

  return (
    <div className="p-5 sm:p-6 space-y-8">
      {/* SECTION 4.1: PROJECTED FUTURE EXPENSES */}
      <div className="bg-gradient-to-br from-amber-50/80 via-orange-50/40 to-white p-5 rounded-2xl border border-amber-200/80 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-amber-200/60 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-amber-500 text-white text-xs font-bold px-2.5 py-0.5 rounded-lg">
                4.1 ประมาณการค่าใช้จ่ายอนาคต
              </span>
              <h3 className="text-lg font-bold text-slate-900">
                วางแผนภาระค่าใช้จ่ายระยะยาวของครอบครัว
              </h3>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              • <b>ผู้ปกครอง/พ่อแม่ ({parentNamesText}):</b> คำนวณค่าใช้จ่ายต่อบุคคลต่อปี ตั้งแต่ปัจจุบัน{' '}
              <b>จนถึงอายุเป้าหมายที่กำหนด</b>
              <br />• <b>ลูก ({allChildren.length} คน: {childNamesText}):</b> คำนวณแยกเป็น{' '}
              <b>ค่าการศึกษา / ค่าประกัน / ค่าใช้จ่ายทั่วไป</b> ต่อปี ตั้งแต่ปัจจุบัน{' '}
              <b>จนถึงอายุเป้าหมายที่กำหนด</b>
            </p>
          </div>
          <div className="bg-white px-4 py-3 rounded-xl border border-amber-200 shadow-sm text-left md:text-right shrink-0">
            <span className="text-xs text-slate-500 block">ยอดประมาณการค่าใช้จ่ายสะสมรวม</span>
            <span className="text-xl sm:text-2xl font-bold text-amber-600">
              {formatTHB(grandProjectedSum)}
            </span>
          </div>
        </div>

        {/* Parents Projection Cards (Until Age 60) */}
        {visibleParents.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <i className="fa-solid fa-user-shield text-blue-600" />
              <span>
                ส่วนของพ่อและแม่: ประมาณการค่าใช้จ่ายต่อบุคคลต่อปี (ตั้งแต่ปัจจุบัน จนถึงอายุ 60 ปี)
              </span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleParents.map((p) => {
                const proj = calculateMemberProjection(p, expenseProjections);
                const memberId = p.id as ConcreteMemberId;
                return (
                  <div
                    key={p.id}
                    className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-8 h-8 rounded-xl ${p.color} text-white flex items-center justify-center font-bold`}
                        >
                          <i className={`fa-solid ${p.icon}`} />
                        </span>
                        <div>
                          <h5 className="font-bold text-slate-900 text-sm">
                            {p.name} ({p.role})
                          </h5>
                          <span className="text-xs text-slate-500">
                            {p.birthDate ? `เกิด ${p.birthDate} • ` : ''}อายุ <b>{getMemberAge(p)} ปี</b> → เป้าหมาย <b>{p.targetAge} ปี</b>
                          </span>
                        </div>
                      </div>
                      <span className="bg-blue-50 text-blue-700 text-xs font-bold px-2.5 py-1 rounded-lg">
                        เหลือ {proj.yearsLeft} ปี
                      </span>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        ประมาณการค่าใช้จ่ายต่อปี (บาท/ปี)
                      </label>
                      <input
                        type="number"
                        step="1000"
                        min="0"
                        value={proj.genAnnual}
                        onChange={(e) =>
                          onUpdateProjectionRate(
                            memberId,
                            'annualGeneral',
                            Math.max(0, parseFloat(e.target.value) || 0),
                            false
                          )
                        }
                        onBlur={(e) =>
                          onUpdateProjectionRate(
                            memberId,
                            'annualGeneral',
                            Math.max(0, parseFloat(e.target.value) || 0),
                            true
                          )
                        }
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm font-bold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div className="bg-slate-900 text-white p-3 rounded-xl flex items-center justify-between">
                      <span className="text-xs text-slate-300">
                        ยอดสะสมถึงอายุ {p.targetAge} ปี ({proj.yearsLeft} ปี):
                      </span>
                      <span className="text-base font-bold text-amber-400">
                        {formatTHB(proj.grandTotal)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Children Projection Cards (Until Age 22, split into 3 sub-categories) */}
        {visibleChildren.length > 0 && (
          <div className="space-y-3 pt-2">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <i className="fa-solid fa-graduation-cap text-emerald-600" />
              <span>
                ส่วนของลูกทั้ง 3 คน: ประมาณการค่าใช้จ่ายต่อคนต่อปี แยกตามหมวด (ตั้งแต่ปัจจุบัน จนถึงอายุ 22 ปี)
              </span>
            </h4>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {visibleChildren.map((c) => {
                const proj = calculateMemberProjection(c, expenseProjections);
                const memberId = c.id as ConcreteMemberId;
                return (
                  <div
                    key={c.id}
                    className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-8 h-8 rounded-xl ${c.color} text-white flex items-center justify-center font-bold`}
                        >
                          <i className={`fa-solid ${c.icon}`} />
                        </span>
                        <div>
                          <h5 className="font-bold text-slate-900 text-sm">
                            {c.name} ({c.role})
                          </h5>
                          <span className="text-xs text-slate-500">
                            {c.birthDate ? `เกิด ${c.birthDate} • ` : ''}อายุ <b>{getMemberAge(c)} ปี</b> → ถึง <b>{c.targetAge} ปี</b>
                          </span>
                        </div>
                      </div>
                      <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-2 py-1 rounded-lg">
                        เหลือ {proj.yearsLeft} ปี
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      <div>
                        <div className="flex justify-between text-xs mb-0.5">
                          <span className="font-semibold text-slate-600">1. ค่าการศึกษา / ปี</span>
                          <span className="text-slate-400">
                            รวม {proj.yearsLeft} ปี: {formatCompactTHB(proj.eduTotal)}
                          </span>
                        </div>
                        <input
                          type="number"
                          step="1000"
                          min="0"
                          value={proj.eduAnnual}
                          onChange={(e) =>
                            onUpdateProjectionRate(
                              memberId,
                              'annualEducation',
                              Math.max(0, parseFloat(e.target.value) || 0),
                              false
                            )
                          }
                          onBlur={(e) =>
                            onUpdateProjectionRate(
                              memberId,
                              'annualEducation',
                              Math.max(0, parseFloat(e.target.value) || 0),
                              true
                            )
                          }
                          className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs mb-0.5">
                          <span className="font-semibold text-slate-600">2. ค่าประกัน / ปี</span>
                          <span className="text-slate-400">
                            รวม {proj.yearsLeft} ปี: {formatCompactTHB(proj.insTotal)}
                          </span>
                        </div>
                        <input
                          type="number"
                          step="1000"
                          min="0"
                          value={proj.insAnnual}
                          onChange={(e) =>
                            onUpdateProjectionRate(
                              memberId,
                              'annualInsurance',
                              Math.max(0, parseFloat(e.target.value) || 0),
                              false
                            )
                          }
                          onBlur={(e) =>
                            onUpdateProjectionRate(
                              memberId,
                              'annualInsurance',
                              Math.max(0, parseFloat(e.target.value) || 0),
                              true
                            )
                          }
                          className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-xs mb-0.5">
                          <span className="font-semibold text-slate-600">
                            3. ค่าใช้จ่ายทั่วไป / ปี
                          </span>
                          <span className="text-slate-400">
                            รวม {proj.yearsLeft} ปี: {formatCompactTHB(proj.genTotal)}
                          </span>
                        </div>
                        <input
                          type="number"
                          step="1000"
                          min="0"
                          value={proj.genAnnual}
                          onChange={(e) =>
                            onUpdateProjectionRate(
                              memberId,
                              'annualGeneral',
                              Math.max(0, parseFloat(e.target.value) || 0),
                              false
                            )
                          }
                          onBlur={(e) =>
                            onUpdateProjectionRate(
                              memberId,
                              'annualGeneral',
                              Math.max(0, parseFloat(e.target.value) || 0),
                              true
                            )
                          }
                          className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    </div>

                    <div className="bg-slate-900 text-white p-3 rounded-xl space-y-1">
                      <div className="flex justify-between text-xs text-slate-300">
                        <span>รวมค่าใช้จ่ายต่อปี:</span>
                        <span className="font-semibold text-white">
                          {formatTHB(proj.annualTotal)} / ปี
                        </span>
                      </div>
                      <div className="flex justify-between items-center pt-1 border-t border-slate-700">
                        <span className="text-xs text-slate-300">
                          สะสมถึงอายุ {c.targetAge} ปี:
                        </span>
                        <span className="text-base font-bold text-amber-400">
                          {formatTHB(proj.grandTotal)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Summary Table of Members' Projections */}
        <div className="bg-white rounded-xl border border-amber-200/80 overflow-hidden">
          <div className="bg-amber-100/50 px-4 py-2.5 border-b border-amber-200/60 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-900">
              ตารางสรุปภาระประมาณการค่าใช้จ่ายในอนาคตรายบุคคล
            </span>
            <span className="text-[11px] text-amber-700">
              *แก้ไขตัวเลขในช่องด้านบน ระบบจะคำนวณยอดสะสมให้อัตโนมัติ
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">สมาชิก</th>
                  <th className="py-2.5 px-4 text-center">อายุปัจจุบัน → เป้าหมาย</th>
                  <th className="py-2.5 px-4 text-center">ระยะเวลาคงเหลือ</th>
                  <th className="py-2.5 px-4 text-right">ค่าการศึกษา/ปี</th>
                  <th className="py-2.5 px-4 text-right">ค่าประกัน/ปี</th>
                  <th className="py-2.5 px-4 text-right">ค่าใช้จ่ายทั่วไป/ปี</th>
                  <th className="py-2.5 px-4 text-right">รวมต่อปี</th>
                  <th className="py-2.5 px-4 text-right text-amber-700">ยอดประมาณการสะสมรวม</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allTargets.map((m) => {
                  const p = calculateMemberProjection(m, expenseProjections);
                  return (
                    <tr key={m.id} className="hover:bg-amber-50/30">
                      <td className="py-2.5 px-4 font-semibold text-slate-800 whitespace-nowrap">
                        {m.name}{' '}
                        <span className="text-xs font-normal text-slate-400">({m.role})</span>
                      </td>
                      <td className="py-2.5 px-4 text-center text-slate-600 whitespace-nowrap">
                        {getMemberAge(m)} → {m.targetAge} ปี
                      </td>
                      <td className="py-2.5 px-4 text-center font-medium text-blue-600 whitespace-nowrap">
                        {p.yearsLeft} ปี
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-600 whitespace-nowrap">
                        {m.group === 'child' ? formatCompactTHB(p.eduAnnual) : '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-600 whitespace-nowrap">
                        {m.group === 'child' ? formatCompactTHB(p.insAnnual) : '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-600 whitespace-nowrap">
                        {formatCompactTHB(p.genAnnual)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-semibold text-slate-800 whitespace-nowrap">
                        {formatCompactTHB(p.annualTotal)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-amber-700 whitespace-nowrap">
                        {formatTHB(p.grandTotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* SECTION 4.2: ACTUAL EXPENSES */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-slate-800 text-white text-xs font-bold px-2.5 py-0.5 rounded-lg">
                4.2 ค่าใช้จ่ายจริง
              </span>
              <h3 className="text-lg font-bold text-slate-900">
                บันทึกค่าใช้จ่ายจริงรายบุคคล (Actual Expenses)
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              รายการค่าใช้จ่ายจริงที่เกิดขึ้นในปัจจุบัน (คำนวณเป็นยอดรวมต่อปีเพื่อนำไปหักลบกับรายได้)
            </p>
          </div>
          <button
            type="button"
            onClick={onAddActualExpense}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-medium shadow-sm transition self-start sm:self-auto cursor-pointer"
          >
            <i className="fa-solid fa-plus" />
            <span>เพิ่มค่าใช้จ่ายจริง</span>
          </button>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3 px-4">สมาชิก</th>
                <th className="py-3 px-4">หมวดหมู่ค่าใช้จ่าย</th>
                <th className="py-3 px-4">รายการ</th>
                <th className="py-3 px-4 text-right">เฉลี่ยต่อเดือน (THB)</th>
                <th className="py-3 px-4 text-right">ยอดจ่ายจริงต่อปี (THB)</th>
                <th className="py-3 px-4 text-center">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {visibleActualExpenses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    ยังไม่มีรายการค่าใช้จ่ายจริงของสมาชิกท่านนี้
                  </td>
                </tr>
              ) : (
                visibleActualExpenses.map((exp) => {
                  const member = familyMembers.find((m) => m.id === exp.memberId) ?? {
                    name: '-',
                    color: 'bg-slate-500',
                  };
                  const cat = actualExpenseCategories.find((c) => c.id === exp.categoryId) ?? {
                    name: 'ค่าใช้จ่ายทั่วไป',
                  };

                  return (
                    <tr key={exp.id} className="hover:bg-slate-50/80 transition">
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
                        <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-700">
                          {cat.name}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">{exp.name}</td>
                      <td className="py-3 px-4 text-right text-slate-500 whitespace-nowrap">
                        {formatTHB(exp.annualAmount / 12)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900 whitespace-nowrap">
                        {formatTHB(exp.annualAmount)}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onEditActualExpense(exp)}
                          aria-label={`แก้ไข ${exp.name}`}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"
                        >
                          <i className="fa-solid fa-pen-to-square" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteActualExpense(exp.id)}
                          aria-label={`ลบ ${exp.name}`}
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
    </div>
  );
}
