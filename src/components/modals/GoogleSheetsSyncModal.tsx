'use client';

import React from 'react';
import { GoogleSheetsMode } from '@/types/finance';

export type SyncStatus =
  | 'loading'
  | 'saved_sheets'
  | 'saving_sheets'
  | 'local_only'
  | 'error';

interface GoogleSheetsSyncModalProps {
  isOpen: boolean;
  syncStatus: SyncStatus;
  sheetsMode: GoogleSheetsMode;
  lastSyncedAt: string | null;
  syncError: string | null;
  onClose: () => void;
  onSyncNow: () => void;
  onReloadFromSheets: () => void;
  onExportJson: () => void;
}

export default function GoogleSheetsSyncModal({
  isOpen,
  syncStatus,
  sheetsMode,
  lastSyncedAt,
  syncError,
  onClose,
  onSyncNow,
  onReloadFromSheets,
  onExportJson,
}: GoogleSheetsSyncModalProps) {
  if (!isOpen) return null;

  const isConfigured = sheetsMode !== 'unconfigured';
  const modeLabel =
    sheetsMode === 'service_account'
      ? 'Google Sheets API v4 (Service Account)'
      : sheetsMode === 'apps_script'
        ? 'Google Apps Script Web App'
        : 'ยังไม่ได้ตั้งค่า (กำลังบันทึกในเครื่องผ่าน localStorage)';

  const formattedTime = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleString('th-TH')
    : '-';

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-emerald-50/70">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <i className="fa-solid fa-table" />
            </span>
            <div>
              <h3 className="font-bold text-slate-900 text-base sm:text-lg">
                ระบบบันทึกถาวรอัตโนมัติลง Google Sheets
              </h3>
              <p className="text-xs text-slate-600">
                ทุกการแก้ไขในหน้าเว็บจะถูกบันทึกอัตโนมัติลง 8 ชีตแยกตามหมวดข้อมูล
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
          >
            <i className="fa-solid fa-xmark text-lg" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto text-sm">
          {/* Status Summary */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">โหมดการเชื่อมต่อ:</span>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                  isConfigured
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {modeLabel}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500">บันทึกล่าสุด:</span>
              <span className="text-xs font-medium text-slate-700">{formattedTime}</span>
            </div>
            {syncError && (
              <div className="mt-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg p-2.5">
                <i className="fa-solid fa-triangle-exclamation mr-1.5" />
                {syncError}
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-2">
            {isConfigured && (
              <>
                <button
                  type="button"
                  disabled={syncStatus === 'saving_sheets'}
                  onClick={onSyncNow}
                  className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer disabled:opacity-60"
                >
                  <i
                    className={`fa-solid ${
                      syncStatus === 'saving_sheets'
                        ? 'fa-spinner fa-spin'
                        : 'fa-cloud-arrow-up'
                    }`}
                  />
                  <span>บันทึกลง Google Sheets ทันที</span>
                </button>
                <button
                  type="button"
                  onClick={onReloadFromSheets}
                  className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer"
                >
                  <i className="fa-solid fa-cloud-arrow-down text-blue-600" />
                  <span>โหลดข้อมูลล่าสุดจาก Google Sheets</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onExportJson}
              className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer"
            >
              <i className="fa-solid fa-download" />
              <span>สำรองไฟล์ JSON</span>
            </button>
          </div>

          {/* 8 Tabs Overview */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              โครงสร้าง 8 ชีตที่จะถูกสร้างอัตโนมัติใน Google Sheets
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {[
                'Members',
                'Assets',
                'Liabilities',
                'Income',
                'ActualExpenses',
                'Projections',
                'Categories',
                'Settings',
              ].map((tab) => (
                <span
                  key={tab}
                  className="text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-lg"
                >
                  {tab}
                </span>
              ))}
            </div>
          </div>

          {/* Setup Instructions */}
          <div className="bg-blue-50/60 border border-blue-200/80 rounded-xl p-4 space-y-3">
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <i className="fa-solid fa-bolt text-blue-600" />
              <span>วิธีเชื่อม Google Sheets แบบเร็ว (2 นาที — แนะนำ)</span>
            </h4>
            <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-700 leading-relaxed">
              <li>
                สร้างไฟล์ Google Sheet ใหม่ 1 ไฟล์ แล้วไปที่เมนู{' '}
                <b>ส่วนขยาย (Extensions) → Apps Script</b>
              </li>
              <li>
                คัดลอกโค้ดทั้งหมดจากไฟล์{' '}
                <code className="bg-white px-1.5 py-0.5 rounded border border-slate-200 font-semibold">
                  google-apps-script/Code.gs
                </code>{' '}
                ไปวางแทนโค้ดเดิมแล้วกดบันทึก
              </li>
              <li>
                กด <b>Deploy → New deployment → Web app</b> ตั้งค่า Execute as: <b>Me</b> และ Who
                has access: <b>Anyone</b> แล้วคัดลอก Web app URL
              </li>
              <li>
                สร้างไฟล์{' '}
                <code className="bg-white px-1.5 py-0.5 rounded border border-slate-200 font-semibold">
                  .env.local
                </code>{' '}
                ที่โฟลเดอร์หลักของโปรเจกต์ แล้วใส่{' '}
                <code className="bg-white px-1.5 py-0.5 rounded border border-slate-200">
                  GOOGLE_APPS_SCRIPT_URL=ลิงก์ของคุณ
                </code>{' '}
                จากนั้นรีสตาร์ทเซิร์ฟเวอร์ Next.js
              </li>
            </ol>
            <p className="text-[11px] text-slate-500 pt-1 border-t border-blue-200/60">
              * รองรับการเชื่อมต่อผ่าน Google Sheets API v4 (Service Account) ด้วยเช่นกัน ดูตัวอย่างตัวแปรทั้งหมดในไฟล์{' '}
              <code>.env.example</code>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
