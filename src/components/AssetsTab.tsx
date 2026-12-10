'use client';

import React, { useMemo, useState } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  ChartOptions,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  AssetCategory,
  AssetItem,
  FamilyMember,
  MemberId,
} from '@/types/finance';
import { formatTHB, getAssetThbValue } from '@/utils/calculations';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

interface AssetsTabProps {
  activeMemberId: MemberId;
  familyMembers: FamilyMember[];
  assets: AssetItem[];
  assetCategories: AssetCategory[];
  usdToThbRate: number;
  priceFlashKey: number;
  onAddAsset: () => void;
  onEditAsset: (asset: AssetItem) => void;
  onDeleteAsset: (id: number) => void;
}

export default function AssetsTab({
  activeMemberId,
  familyMembers,
  assets,
  assetCategories,
  usdToThbRate,
  priceFlashKey,
  onAddAsset,
  onEditAsset,
  onDeleteAsset,
}: AssetsTabProps) {
  const [filterCat, setFilterCat] = useState<string>('ALL');

  const effectiveFilterCat = useMemo(() => {
    if (filterCat === 'ALL') return 'ALL';
    return assetCategories.some((c) => c.id === filterCat) ? filterCat : 'ALL';
  }, [filterCat, assetCategories]);

  const memberAssets = useMemo(() => {
    return activeMemberId === 'ALL'
      ? assets
      : assets.filter((a) => a.memberId === activeMemberId);
  }, [activeMemberId, assets]);

  const filteredAssets = useMemo(() => {
    return effectiveFilterCat === 'ALL'
      ? memberAssets
      : memberAssets.filter((a) => a.categoryId === effectiveFilterCat);
  }, [effectiveFilterCat, memberAssets]);

  const categoryTotals = useMemo(() => {
    return assetCategories.map((cat) => {
      const sum = memberAssets
        .filter((a) => a.categoryId === cat.id)
        .reduce((acc, a) => acc + getAssetThbValue(a, assetCategories, usdToThbRate), 0);
      return { cat, sum };
    });
  }, [assetCategories, memberAssets, usdToThbRate]);

  const nonZeroCategories = useMemo(
    () => categoryTotals.filter((item) => item.sum > 0),
    [categoryTotals]
  );

  const doughnutData = useMemo(
    () => ({
      labels: nonZeroCategories.map((item) => item.cat.name),
      datasets: [
        {
          data: nonZeroCategories.map((item) => item.sum),
          backgroundColor: nonZeroCategories.map((item) => item.cat.color),
          borderWidth: 2,
          borderColor: '#ffffff',
        },
      ],
    }),
    [nonZeroCategories]
  );

  const doughnutOptions = useMemo<ChartOptions<'doughnut'>>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: '60%',
      plugins: {
        legend: {
          position: 'right',
          labels: {
            font: { family: 'Prompt, sans-serif', size: 11 },
            boxWidth: 10,
          },
        },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.label}: ${formatTHB(Number(ctx.raw))}`,
          },
        },
      },
    }),
    []
  );

  const comparisonBarData = useMemo(() => {
    if (activeMemberId === 'ALL') {
      const members = familyMembers.filter((m) => m.id !== 'ALL');
      return {
        labels: members.map((m) => m.name),
        datasets: [
          {
            label: 'สินทรัพย์ลงทุน (Unit)',
            data: members.map((m) =>
              assets
                .filter(
                  (a) =>
                    a.memberId === m.id &&
                    assetCategories.find((c) => c.id === a.categoryId)?.type === 'market'
                )
                .reduce((s, a) => s + getAssetThbValue(a, assetCategories, usdToThbRate), 0)
            ),
            backgroundColor: '#2563eb',
            borderRadius: 5,
          },
          {
            label: 'ประกันภัย',
            data: members.map((m) =>
              assets
                .filter(
                  (a) =>
                    a.memberId === m.id &&
                    assetCategories.find((c) => c.id === a.categoryId)?.type === 'fixed'
                )
                .reduce((s, a) => s + getAssetThbValue(a, assetCategories, usdToThbRate), 0)
            ),
            backgroundColor: '#9333ea',
            borderRadius: 5,
          },
        ],
      };
    }

    return {
      labels: nonZeroCategories.map((item) => item.cat.name),
      datasets: [
        {
          label: 'มูลค่า (THB)',
          data: nonZeroCategories.map((item) => item.sum),
          backgroundColor: nonZeroCategories.map((item) => item.cat.color),
          borderRadius: 5,
        },
      ],
    };
  }, [activeMemberId, familyMembers, assets, assetCategories, usdToThbRate, nonZeroCategories]);

  const comparisonBarOptions = useMemo<ChartOptions<'bar'>>(() => {
    if (activeMemberId === 'ALL') {
      return {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { stacked: true, grid: { display: false } },
          y: {
            stacked: true,
            ticks: {
              callback: (v) => '฿' + (Number(v) / 1000000).toFixed(1) + 'M',
            },
          },
        },
        plugins: {
          legend: {
            labels: { font: { family: 'Prompt, sans-serif', size: 11 } },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.dataset.label}: ${formatTHB(Number(ctx.raw))}`,
            },
          },
        },
      };
    }

    return {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { grid: { display: false } },
        y: {
          ticks: {
            callback: (v) => '฿' + Number(v).toLocaleString('th-TH'),
          },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => ` มูลค่า: ${formatTHB(Number(ctx.raw))}`,
          },
        },
      },
    };
  }, [activeMemberId]);

  const toggleAssetCatFilter = (catId: string) => {
    setFilterCat((prev) => (prev === catId ? 'ALL' : catId));
  };

  return (
    <div className="p-5 sm:p-6 space-y-6">
      {/* Header & Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">พอร์ตสินทรัพย์และการลงทุน (Assets)</h3>
          <p className="text-xs text-slate-500">
            กลุ่มหุ้น กองทุน คริปโต คำนวณจาก Unit × ราคาล่าสุดอัตโนมัติ • กลุ่มประกันกรอกเป็นยอดเงินสะสม
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={effectiveFilterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="bg-slate-50 border border-slate-300 text-slate-700 text-xs sm:text-sm rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">ทุกหมวดหมู่สินทรัพย์ ({assetCategories.length})</option>
            {assetCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onAddAsset}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-medium shadow-sm transition cursor-pointer"
          >
            <i className="fa-solid fa-plus" />
            <span>เพิ่มสินทรัพย์</span>
          </button>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-slate-50/70 p-4 rounded-2xl border border-slate-200/80 flex flex-col">
          <h4 className="text-sm font-bold text-slate-800 mb-2">สัดส่วนสินทรัพย์ตามหมวดหมู่</h4>
          <div className="relative flex-1 min-h-[220px]">
            {nonZeroCategories.length > 0 ? (
              <Doughnut data={doughnutData} options={doughnutOptions} />
            ) : (
              <div className="h-full min-h-[220px] flex items-center justify-center text-xs text-slate-400">
                ยังไม่มีข้อมูลสินทรัพย์สำหรับแสดงกราฟ
              </div>
            )}
          </div>
        </div>
        <div className="lg:col-span-7 bg-slate-50/70 p-4 rounded-2xl border border-slate-200/80 flex flex-col">
          <h4 className="text-sm font-bold text-slate-800 mb-2">
            {activeMemberId === 'ALL'
              ? 'เปรียบเทียบสินทรัพย์รายบุคคล (ลงทุน vs ประกันภัย)'
              : 'มูลค่าสินทรัพย์แยกตามหมวดหมู่'}
          </h4>
          <div className="relative flex-1 min-h-[220px]">
            {activeMemberId === 'ALL' || nonZeroCategories.length > 0 ? (
              <Bar data={comparisonBarData} options={comparisonBarOptions} />
            ) : (
              <div className="h-full min-h-[220px] flex items-center justify-center text-xs text-slate-400">
                ยังไม่มีข้อมูลสินทรัพย์สำหรับแสดงกราฟ
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Category Quick Summary Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
        {categoryTotals.map(({ cat, sum }) => {
          const isSel = effectiveFilterCat === cat.id;
          return (
            <div
              key={cat.id}
              onClick={() => toggleAssetCatFilter(cat.id)}
              className={`cursor-pointer p-3 rounded-xl border transition-all ${
                isSel
                  ? 'bg-blue-50 border-blue-500 ring-1 ring-blue-500'
                  : 'bg-slate-50/70 border-slate-200 hover:bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-slate-700 truncate">{cat.name}</span>
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
              </div>
              <p className="text-sm font-bold text-slate-900 mt-1 truncate">{formatTHB(sum)}</p>
              <span className="text-[10px] text-slate-400 block">
                {cat.type === 'market' ? 'Unit × Price' : 'ยอดเงินประกัน'}
              </span>
            </div>
          );
        })}
      </div>

      {/* Assets Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
              <th className="py-3 px-4">เจ้าของ</th>
              <th className="py-3 px-4">หมวดหมู่</th>
              <th className="py-3 px-4">ชื่อสินทรัพย์ / Ticker</th>
              <th className="py-3 px-4 text-right">จำนวน (Units)</th>
              <th className="py-3 px-4 text-right">ราคาล่าสุด / หน่วย</th>
              <th className="py-3 px-4 text-right">มูลค่ารวม (THB)</th>
              <th className="py-3 px-4 text-center">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filteredAssets.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-400">
                  ไม่พบรายการสินทรัพย์ในหมวดหมู่นี้
                </td>
              </tr>
            ) : (
              filteredAssets.map((a) => {
                const member = familyMembers.find((m) => m.id === a.memberId) ?? {
                  name: '-',
                  role: '',
                  color: 'bg-slate-500',
                };
                const cat = assetCategories.find((c) => c.id === a.categoryId) ?? {
                  name: '-',
                  type: 'fixed' as const,
                  color: '#64748b',
                };
                const val = getAssetThbValue(a, assetCategories, usdToThbRate);
                const isMarket = cat.type === 'market';
                const flashClass = priceFlashKey > 0 && isMarket ? 'price-flash' : '';

                return (
                  <tr key={a.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-6 h-6 rounded-full ${member.color} text-white text-[10px] flex items-center justify-center font-bold`}
                        >
                          {member.name.charAt(0)}
                        </span>
                        <div>
                          <span className="font-medium text-slate-800 text-xs sm:text-sm">
                            {member.name}
                          </span>
                          <span className="text-[11px] text-slate-400 block">{member.role}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-700">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: cat.color }}
                        />
                        {cat.name}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      <div>{a.symbol}</div>
                      {isMarket && a.ticker && (
                        <span className="text-[11px] font-normal text-slate-400">
                          Ticker: {a.ticker}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {isMarket ? (
                        Number(a.units).toLocaleString('en-US', { maximumFractionDigits: 6 })
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>
                    <td
                      key={`price-${a.id}-${priceFlashKey}`}
                      className={`py-3 px-4 text-right whitespace-nowrap ${flashClass}`}
                    >
                      {isMarket ? (
                        <div>
                          <div>
                            {Number(a.price).toLocaleString('en-US', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 4,
                            })}{' '}
                            {a.currency}
                          </div>
                          {a.priceSource && (
                            <span className="text-[10px] text-emerald-600 font-medium block">
                              {a.priceSource}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">ยอดเงินตรง</span>
                      )}
                    </td>
                    <td
                      key={`val-${a.id}-${priceFlashKey}`}
                      className={`py-3 px-4 text-right whitespace-nowrap font-bold text-slate-900 ${flashClass}`}
                    >
                      {formatTHB(val)}
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onEditAsset(a)}
                        aria-label={`แก้ไข ${a.symbol}`}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg cursor-pointer"
                      >
                        <i className="fa-solid fa-pen-to-square" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAsset(a.id)}
                        aria-label={`ลบ ${a.symbol}`}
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
