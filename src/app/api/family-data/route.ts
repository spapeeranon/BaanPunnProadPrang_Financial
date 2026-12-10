import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth';
import {
  loadUserFinancialData,
  saveUserFinancialData,
} from '@/lib/userDataStore';
import { getUserByUsername } from '@/lib/userStore';
import { FamilyFinancialSnapshot } from '@/types/finance';

export const dynamic = 'force-dynamic';

function unauthorizedClearSession() {
  const res = NextResponse.json(
    { ok: false, error: 'Unauthorized' },
    { status: 401 }
  );
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return res;
}

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (!session) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized' },
      { status: 401 }
    );
  }

  const existingUser = await getUserByUsername(session.username);
  if (!existingUser) {
    return unauthorizedClearSession();
  }

  try {
    const result = await loadUserFinancialData(existingUser.username);
    return NextResponse.json({
      configured: result.configured,
      mode: result.mode,
      username: existingUser.username,
      role: existingUser.role,
      hasData: result.hasData,
      snapshot: result.snapshot,
    });
  } catch (err) {
    return NextResponse.json(
      {
        configured: true,
        mode: 'apps_script',
        username: existingUser.username,
        role: existingUser.role,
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
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (!session) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized' },
      { status: 401 }
    );
  }

  const existingUser = await getUserByUsername(session.username);
  if (!existingUser) {
    return unauthorizedClearSession();
  }

  try {
    const body = (await req.json()) as { snapshot?: FamilyFinancialSnapshot };
    if (!body?.snapshot || !Array.isArray(body.snapshot.familyMembers)) {
      return NextResponse.json(
        { ok: false, error: 'รูปแบบข้อมูลไม่ถูกต้อง' },
        { status: 400 }
      );
    }

    const result = await saveUserFinancialData(existingUser.username, body.snapshot);
    return NextResponse.json({
      ok: true,
      configured: result.configured,
      mode: result.mode,
      updatedAt: result.updatedAt,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถบันทึกข้อมูลได้',
      },
      { status: 502 }
    );
  }
}
