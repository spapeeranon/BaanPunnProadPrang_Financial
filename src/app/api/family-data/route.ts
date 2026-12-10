import { NextRequest, NextResponse } from 'next/server';
import { FamilyFinancialSnapshot } from '@/types/finance';
import {
  getGoogleSheetsMode,
  loadFamilyDataFromGoogleSheets,
  saveFamilyDataToGoogleSheets,
} from '@/lib/googleSheets';

export const dynamic = 'force-dynamic';

export async function GET() {
  const mode = getGoogleSheetsMode();

  if (mode === 'unconfigured') {
    return NextResponse.json({
      configured: false,
      mode,
      hasData: false,
      snapshot: null,
    });
  }

  try {
    const { snapshot } = await loadFamilyDataFromGoogleSheets();
    return NextResponse.json({
      configured: true,
      mode,
      hasData: snapshot !== null,
      snapshot,
    });
  } catch (err) {
    return NextResponse.json(
      {
        configured: true,
        mode,
        hasData: false,
        snapshot: null,
        error:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดข้อมูลจาก Google Sheets ได้',
      },
      { status: 502 }
    );
  }
}

export async function PUT(req: NextRequest) {
  const mode = getGoogleSheetsMode();

  if (mode === 'unconfigured') {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        mode,
        error: 'ยังไม่ได้ตั้งค่า Google Sheets ใน .env.local',
      },
      { status: 400 }
    );
  }

  try {
    const body = (await req.json()) as { snapshot?: FamilyFinancialSnapshot };
    if (!body?.snapshot || !Array.isArray(body.snapshot.familyMembers)) {
      return NextResponse.json(
        { ok: false, error: 'รูปแบบข้อมูลไม่ถูกต้อง' },
        { status: 400 }
      );
    }

    const result = await saveFamilyDataToGoogleSheets(body.snapshot);
    return NextResponse.json({
      ok: true,
      configured: true,
      mode: result.mode,
      updatedAt: result.updatedAt,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        configured: true,
        mode,
        error:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถบันทึกข้อมูลลง Google Sheets ได้',
      },
      { status: 502 }
    );
  }
}
