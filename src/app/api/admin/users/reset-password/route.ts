import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/adminAuth';
import { resetUserPassword } from '@/lib/userStore';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const authResult = await requireAdminSession(req);
  if ('errorResponse' in authResult) {
    return authResult.errorResponse;
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      username?: unknown;
      newPassword?: unknown;
    };

    const username = typeof body?.username === 'string' ? body.username : '';
    const newPassword =
      typeof body?.newPassword === 'string' ? body.newPassword : '';

    const user = await resetUserPassword(username, newPassword);
    return NextResponse.json({ ok: true, user });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'ไม่สามารถรีเซ็ตรหัสผ่านได้';
    const status = msg.startsWith('ไม่พบชื่อผู้ใช้') ? 404 : 400;
    return NextResponse.json({ ok: false, error: msg }, { status });
  }
}
