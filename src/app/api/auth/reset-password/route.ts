import { NextRequest, NextResponse } from 'next/server';
import { changeUserPassword } from '@/lib/userStore';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      username?: unknown;
      oldPassword?: unknown;
      newPassword?: unknown;
      confirmNewPassword?: unknown;
    };

    const username = typeof body?.username === 'string' ? body.username : '';
    const oldPassword =
      typeof body?.oldPassword === 'string' ? body.oldPassword : '';
    const newPassword =
      typeof body?.newPassword === 'string' ? body.newPassword : '';
    const confirmNewPassword =
      typeof body?.confirmNewPassword === 'string'
        ? body.confirmNewPassword
        : '';

    if (newPassword !== confirmNewPassword) {
      return NextResponse.json(
        { ok: false, error: 'รหัสผ่านใหม่และยืนยันรหัสผ่านใหม่ไม่ตรงกัน' },
        { status: 400 }
      );
    }

    const updated = await changeUserPassword({
      username,
      oldPassword,
      newPassword,
    });

    return NextResponse.json({
      ok: true,
      user: {
        username: updated.username,
        role: updated.role,
      },
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนรหัสผ่านได้';
    const status = msg === 'ชื่อผู้ใช้หรือรหัสผ่านเดิมไม่ถูกต้อง' ? 401 : 400;
    return NextResponse.json({ ok: false, error: msg }, { status });
  }
}
