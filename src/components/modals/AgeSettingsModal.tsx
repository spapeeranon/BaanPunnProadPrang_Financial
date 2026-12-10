'use client';

import React, { useEffect, useState } from 'react';
import { ConcreteMemberId, FamilyMember } from '@/types/finance';
import { calculateAgeFromBirthDate, parseBirthDate } from '@/utils/calculations';

interface AgeSettingsModalProps {
  isOpen: boolean;
  familyMembers: FamilyMember[];
  onClose: () => void;
  onSaveBirthDates: (birthDates: Record<ConcreteMemberId, string>) => void;
}

export default function AgeSettingsModal({
  isOpen,
  familyMembers,
  onClose,
  onSaveBirthDates,
}: AgeSettingsModalProps) {
  const members = familyMembers.filter((m) => m.id !== 'ALL');
  const [birthDateDraft, setBirthDateDraft] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const initial: Record<string, string> = {};
    members.forEach((m) => {
      initial[m.id] = m.birthDate ?? '';
    });
    setBirthDateDraft(initial);
    setFormError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, familyMembers]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = {} as Record<ConcreteMemberId, string>;

    for (const m of members) {
      const val = (birthDateDraft[m.id] ?? '').trim();
      const parsed = parseBirthDate(val);
      if (!parsed) {
        setFormError(
          `วันเดือนปีเกิดของ "${m.name}" ไม่ถูกต้อง กรุณากรอกรูปแบบ dd.mm.yyyy (ค.ศ.) เช่น 15.05.1982`
        );
        return;
      }
      if (parsed.getTime() > Date.now()) {
        setFormError(`วันเดือนปีเกิดของ "${m.name}" ต้องไม่เกินวันปัจจุบัน`);
        return;
      }
      updated[m.id as ConcreteMemberId] = val;
    }

    setFormError(null);
    onSaveBirthDates(updated);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-amber-50">
          <div>
            <h3 className="font-bold text-slate-800 text-lg">ตั้งค่าวันเดือนปีเกิดของสมาชิก</h3>
            <p className="text-xs text-slate-500">
              กรอกรูปแบบ <b>dd.mm.yyyy (ค.ศ.)</b> เช่น 15.05.1982 ระบบจะคำนวณอายุและปีประมาณการอัตโนมัติ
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
        <form onSubmit={handleSubmit} className="p-6 space-y-3">
          {members.map((m) => {
            const val = birthDateDraft[m.id] ?? '';
            const computedAge = calculateAgeFromBirthDate(val);
            const isValid = computedAge !== null;
            const yearsLeft =
              isValid && m.targetAge !== null ? Math.max(0, m.targetAge - computedAge) : null;

            return (
              <div
                key={m.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800 text-sm">{m.name}</span>
                    <span className="text-xs text-slate-500">({m.role})</span>
                  </div>
                  <span className="text-[11px] text-slate-500 block">
                    ประมาณการถึงอายุ {m.targetAge} ปี
                    {isValid && yearsLeft !== null && (
                      <span className="text-emerald-700 font-semibold ml-1.5">
                        • อายุ {computedAge} ปี (เหลือ {yearsLeft} ปี)
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex flex-col items-end">
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="dd.mm.yyyy"
                    maxLength={10}
                    required
                    aria-label={`วันเดือนปีเกิดของ ${m.name}`}
                    value={val}
                    onChange={(e) => {
                      setFormError(null);
                      setBirthDateDraft((prev) => ({
                        ...prev,
                        [m.id]: e.target.value,
                      }));
                    }}
                    className={`w-36 bg-white border rounded-lg px-2.5 py-1.5 text-center font-semibold text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                      val && !isValid
                        ? 'border-rose-400 focus:ring-rose-500'
                        : 'border-slate-300 focus:ring-amber-500'
                    }`}
                  />
                  {val && !isValid && (
                    <span className="text-[10px] text-rose-600 mt-0.5">
                      รูปแบบ dd.mm.yyyy (ค.ศ.)
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {formError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl px-3 py-2">
              <i className="fa-solid fa-circle-exclamation mr-1.5" />
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium cursor-pointer"
            >
              บันทึกวันเดือนปีเกิด
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
