'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActualExpenseItem,
  AssetItem,
  ConcreteMemberId,
  DebtItem,
  FamilyMember,
  IncomeItem,
  MemberGroup,
} from '@/types/finance';
import { calculateAgeFromBirthDate, parseBirthDate } from '@/utils/calculations';

interface MemberManagerModalProps {
  isOpen: boolean;
  familyMembers: FamilyMember[];
  assets: AssetItem[];
  debts: DebtItem[];
  incomes: IncomeItem[];
  actualExpenses: ActualExpenseItem[];
  onClose: () => void;
  onSaveMember: (member: Omit<FamilyMember, 'id' | 'age'> & { id?: ConcreteMemberId }) => void;
  onDeleteMember: (memberId: ConcreteMemberId) => void;
}

const COLOR_OPTIONS = [
  { value: 'bg-blue-600', label: 'น้ำเงิน' },
  { value: 'bg-rose-500', label: 'ชมพูแดง' },
  { value: 'bg-emerald-600', label: 'เขียวมรกต' },
  { value: 'bg-amber-500', label: 'เหลืองอำพัน' },
  { value: 'bg-purple-600', label: 'ม่วง' },
  { value: 'bg-indigo-600', label: 'คราม' },
  { value: 'bg-teal-600', label: 'เขียวน้ำทะเล' },
  { value: 'bg-orange-500', label: 'ส้ม' },
];

const ICON_OPTIONS = [
  { value: 'fa-user-tie', label: 'ผู้ใหญ่/พ่อ' },
  { value: 'fa-user', label: 'ทั่วไป/แม่' },
  { value: 'fa-user-graduate', label: 'นักเรียนโต' },
  { value: 'fa-child-reaching', label: 'เด็กชาย' },
  { value: 'fa-child-dress', label: 'เด็กหญิง' },
  { value: 'fa-baby', label: 'เด็กเล็ก' },
  { value: 'fa-person-cane', label: 'ผู้สูงอายุ' },
  { value: 'fa-heart', label: 'ครอบครัว' },
];

export default function MemberManagerModal({
  isOpen,
  familyMembers,
  assets,
  debts,
  incomes,
  actualExpenses,
  onClose,
  onSaveMember,
  onDeleteMember,
}: MemberManagerModalProps) {
  const concreteMembers = useMemo(
    () => familyMembers.filter((m) => m.id !== 'ALL'),
    [familyMembers]
  );

  const [editingId, setEditingId] = useState<ConcreteMemberId | null>(null);
  const [name, setName] = useState<string>('');
  const [role, setRole] = useState<string>('');
  const [group, setGroup] = useState<'parent' | 'child'>('child');
  const [birthDate, setBirthDate] = useState<string>('');
  const [targetAge, setTargetAge] = useState<string>('22');
  const [color, setColor] = useState<string>('bg-indigo-600');
  const [icon, setIcon] = useState<string>('fa-user');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<ConcreteMemberId | null>(null);

  const formTopRef = useRef<HTMLFormElement | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setRole('');
    setGroup('child');
    setBirthDate('');
    setTargetAge('22');
    setColor('bg-indigo-600');
    setIcon('fa-user');
    setFormError(null);
  };

  useEffect(() => {
    if (!isOpen) return;
    resetForm();
    setConfirmDeleteId(null);
  }, [isOpen]);

  if (!isOpen) return null;

  const getLinkedCounts = (memberId: ConcreteMemberId) => {
    const assetCount = assets.filter((a) => a.memberId === memberId).length;
    const debtCount = debts.filter((d) => d.memberId === memberId).length;
    const incomeCount = incomes.filter((i) => i.memberId === memberId).length;
    const expenseCount = actualExpenses.filter((e) => e.memberId === memberId).length;
    return {
      assetCount,
      debtCount,
      incomeCount,
      expenseCount,
      total: assetCount + debtCount + incomeCount + expenseCount,
    };
  };

  const handleStartEdit = (member: FamilyMember) => {
    setEditingId(member.id);
    setName(member.name);
    setRole(member.role);
    const normalizedGroup: 'parent' | 'child' =
      member.group === 'parent' ? 'parent' : 'child';
    setGroup(normalizedGroup);
    setBirthDate(member.birthDate ?? '');
    setTargetAge(
      member.targetAge !== null
        ? String(member.targetAge)
        : normalizedGroup === 'parent'
          ? '60'
          : '22'
    );
    setColor(member.color || 'bg-indigo-600');
    setIcon(member.icon || 'fa-user');
    setFormError(null);
    setConfirmDeleteId(null);
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleGroupChange = (nextGroup: 'parent' | 'child') => {
    setGroup(nextGroup);
    if (!editingId) {
      setTargetAge(nextGroup === 'parent' ? '60' : '22');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanRole = role.trim();
    const cleanDob = birthDate.trim();
    const parsedTarget = Number(targetAge);

    if (!cleanName) {
      setFormError('กรุณากรอกชื่อสมาชิก');
      return;
    }
    if (!cleanRole) {
      setFormError('กรุณากรอกบทบาทหรือความสัมพันธ์ (เช่น พ่อ, แม่, ลูก)');
      return;
    }

    const parsedDob = parseBirthDate(cleanDob);
    if (!parsedDob) {
      setFormError(
        'วันเดือนปีเกิดไม่ถูกต้อง กรุณากรอกรูปแบบ dd.mm.yyyy (ค.ศ.) เช่น 15.05.1982'
      );
      return;
    }
    if (parsedDob.getTime() > Date.now()) {
      setFormError('วันเดือนปีเกิดต้องไม่เกินวันปัจจุบัน');
      return;
    }
    if (!Number.isFinite(parsedTarget) || parsedTarget < 1 || parsedTarget > 120) {
      setFormError('กรุณากรอกอายุเป้าหมายประมาณการระหว่าง 1 - 120 ปี');
      return;
    }

    setFormError(null);
    onSaveMember({
      id: editingId ?? undefined,
      name: cleanName,
      role: cleanRole,
      group: group as MemberGroup,
      birthDate: cleanDob,
      targetAge: Math.round(parsedTarget),
      color,
      icon,
    });
    resetForm();
  };

  const previewAge = calculateAgeFromBirthDate(birthDate);

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-indigo-50 to-blue-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <i className="fa-solid fa-users-gear text-base" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-base sm:text-lg">
                จัดการสมาชิกในครอบครัว (เพิ่ม / แก้ไข / ลบ)
              </h3>
              <p className="text-xs text-slate-500">
                ปรับรายชื่อสมาชิก วันเกิด และอายุเป้าหมายสำหรับคำนวณประมาณการ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างจัดการสมาชิก"
            className="text-slate-400 hover:text-slate-600 p-1.5 cursor-pointer"
          >
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          {/* Add / Edit Form */}
          <form
            ref={formTopRef}
            onSubmit={handleSubmit}
            className="bg-slate-50 rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <i
                  className={`fa-solid ${
                    editingId ? 'fa-pen-to-square text-amber-600' : 'fa-user-plus text-indigo-600'
                  }`}
                />
                <span>
                  {editingId
                    ? `แก้ไขข้อมูลสมาชิก: ${concreteMembers.find((m) => m.id === editingId)?.name ?? ''}`
                    : 'เพิ่มสมาชิกครอบครัวใหม่'}
                </span>
              </h4>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs text-slate-500 hover:text-slate-700 underline cursor-pointer"
                >
                  ยกเลิกการแก้ไข
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ชื่อสมาชิก *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    setFormError(null);
                    setName(e.target.value);
                  }}
                  placeholder="เช่น คุณปู่, น้องปัน"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  บทบาท / ความสัมพันธ์ *
                </label>
                <input
                  type="text"
                  required
                  value={role}
                  onChange={(e) => {
                    setFormError(null);
                    setRole(e.target.value);
                  }}
                  placeholder="เช่น พ่อ, แม่, ลูกคนโต, ปู่"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  วันเดือนปีเกิด (dd.mm.yyyy ค.ศ.) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  value={birthDate}
                  onChange={(e) => {
                    setFormError(null);
                    setBirthDate(e.target.value);
                  }}
                  placeholder="เช่น 15.05.1982"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {birthDate && (
                  <span
                    className={`text-[11px] mt-1 block ${
                      previewAge !== null ? 'text-emerald-700 font-medium' : 'text-rose-600'
                    }`}
                  >
                    {previewAge !== null
                      ? `อายุปัจจุบัน: ${previewAge} ปี`
                      : 'กรุณากรอกรูปแบบ dd.mm.yyyy (ค.ศ.)'}
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  อายุเป้าหมายประมาณการ (ปี) *
                </label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  required
                  value={targetAge}
                  onChange={(e) => {
                    setFormError(null);
                    setTargetAge(e.target.value);
                  }}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Group Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                กลุ่มการคำนวณประมาณการค่าใช้จ่าย
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleGroupChange('parent')}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition cursor-pointer ${
                    group === 'parent'
                      ? 'bg-blue-50 border-blue-500 text-blue-800 ring-1 ring-blue-500'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <i className="fa-solid fa-user-shield text-sm shrink-0" />
                  <div>
                    <div className="text-xs font-bold">ผู้ปกครอง / ผู้ใหญ่</div>
                    <div className="text-[11px] opacity-80">คำนวณค่าใช้จ่ายทั่วไปรายปี</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleGroupChange('child')}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition cursor-pointer ${
                    group === 'child'
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-1 ring-emerald-500'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <i className="fa-solid fa-graduation-cap text-sm shrink-0" />
                  <div>
                    <div className="text-xs font-bold">บุตร / ลูก</div>
                    <div className="text-[11px] opacity-80">แยกค่าการศึกษา + ประกัน + ทั่วไป</div>
                  </div>
                </button>
              </div>
            </div>

            {/* Color & Icon Swatches */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  สีประจำตัว
                </label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_OPTIONS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      title={c.label}
                      onClick={() => setColor(c.value)}
                      className={`w-7 h-7 rounded-lg ${c.value} transition cursor-pointer flex items-center justify-center text-white text-xs ${
                        color === c.value ? 'ring-2 ring-offset-2 ring-slate-800 scale-105' : 'opacity-80 hover:opacity-100'
                      }`}
                    >
                      {color === c.value && <i className="fa-solid fa-check" />}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ไอคอน
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ICON_OPTIONS.map((ic) => (
                    <button
                      key={ic.value}
                      type="button"
                      title={ic.label}
                      onClick={() => setIcon(ic.value)}
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center text-xs transition cursor-pointer ${
                        icon === ic.value
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <i className={`fa-solid ${ic.value}`} />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {formError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl px-3 py-2 flex items-center gap-2">
                <i className="fa-solid fa-circle-exclamation shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs sm:text-sm font-medium cursor-pointer hover:bg-slate-100"
                >
                  ยกเลิก
                </button>
              )}
              <button
                type="submit"
                className={`px-5 py-2 rounded-xl text-white text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer flex items-center gap-2 ${
                  editingId
                    ? 'bg-amber-500 hover:bg-amber-600'
                    : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                <i className={`fa-solid ${editingId ? 'fa-floppy-disk' : 'fa-plus'}`} />
                <span>{editingId ? 'บันทึกการแก้ไขสมาชิก' : 'เพิ่มสมาชิกใหม่'}</span>
              </button>
            </div>
          </form>

          {/* Existing Members List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-800 text-sm">
                รายชื่อสมาชิกปัจจุบัน ({concreteMembers.length} คน)
              </h4>
              <span className="text-[11px] text-slate-500">
                ต้องมีสมาชิกอย่างน้อย 1 คนในระบบ
              </span>
            </div>

            <div className="space-y-2.5">
              {concreteMembers.map((m) => {
                const age = m.birthDate ? calculateAgeFromBirthDate(m.birthDate) : m.age;
                const counts = getLinkedCounts(m.id);
                const isConfirmingDelete = confirmDeleteId === m.id;
                const disableDelete = concreteMembers.length <= 1;

                return (
                  <div
                    key={m.id}
                    className={`rounded-xl border p-3.5 transition ${
                      editingId === m.id
                        ? 'bg-amber-50/60 border-amber-300'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-10 h-10 rounded-xl ${m.color} text-white flex items-center justify-center shrink-0 shadow-sm`}
                        >
                          <i className={`fa-solid ${m.icon}`} />
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">{m.name}</span>
                            <span className="text-xs text-slate-600">({m.role})</span>
                            <span
                              className={`text-[11px] px-2 py-0.5 rounded-md font-medium ${
                                m.group === 'parent'
                                  ? 'bg-blue-50 text-blue-700'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {m.group === 'parent' ? 'ผู้ปกครอง' : 'บุตร'}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                            <span>
                              เกิด: {m.birthDate || '-'} • อายุ {age ?? '-'} ปี → เป้าหมาย{' '}
                              {m.targetAge ?? '-'} ปี
                            </span>
                            {counts.total > 0 && (
                              <span className="text-slate-400">
                                ({counts.total} รายการที่ผูกอยู่)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(m)}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition cursor-pointer flex items-center gap-1.5"
                        >
                          <i className="fa-solid fa-pen text-[11px]" />
                          <span>แก้ไข</span>
                        </button>
                        <button
                          type="button"
                          disabled={disableDelete}
                          onClick={() =>
                            setConfirmDeleteId(isConfirmingDelete ? null : m.id)
                          }
                          title={
                            disableDelete
                              ? 'ไม่สามารถลบสมาชิกคนสุดท้ายได้'
                              : `ลบสมาชิก ${m.name}`
                          }
                          className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
                        >
                          <i className="fa-solid fa-trash-can text-[11px]" />
                          <span>ลบ</span>
                        </button>
                      </div>
                    </div>

                    {isConfirmingDelete && (
                      <div className="mt-3 pt-3 border-t border-rose-200 bg-rose-50/70 -mx-3.5 -mb-3.5 px-3.5 py-2.5 rounded-b-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <p className="text-xs text-rose-800">
                          ยืนยันการลบ <b>{m.name}</b>?
                          {counts.total > 0
                            ? ` ข้อมูลที่ผูกอยู่ ${counts.total} รายการ (สินทรัพย์ ${counts.assetCount}, หนี้สิน ${counts.debtCount}, รายได้ ${counts.incomeCount}, ค่าใช้จ่ายจริง ${counts.expenseCount}) จะถูกลบออกด้วย`
                            : ' สมาชิกนี้ยังไม่มีรายการทางการเงินผูกอยู่'}
                        </p>
                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-3 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs cursor-pointer"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteMember(m.id);
                              setConfirmDeleteId(null);
                              if (editingId === m.id) resetForm();
                            }}
                            className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            ยืนยันลบสมาชิก
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-medium cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
}
