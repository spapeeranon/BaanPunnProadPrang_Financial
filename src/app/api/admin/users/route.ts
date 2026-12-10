import { NextRequest, NextResponse } from 'next/server';
import { createEmptyUserSnapshot } from '@/data/familyInitialData';
import { UserRole } from '@/lib/auth';
import { requireAdminSession } from '@/lib/adminAuth';
import { saveUserFinancialData, deleteUserFinancialData } from '@/lib/userDataStore';
import { createUser, deleteUser, listUsers } from '@/lib/userStore';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const authResult = await requireAdminSession(req);
  if ('errorResponse' in authResult) {
    return authResult.errorResponse;
  }

  try {
    const users = await listUsers();
    return NextResponse.json({
      ok: true,
      users,
      currentUser: authResult.session.username,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดรายชื่อผู้ใช้งานได้',
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const authResult = await requireAdminSession(req);
  if ('errorResponse' in authResult) {
    return authResult.errorResponse;
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      username?: unknown;
      password?: unknown;
      role?: unknown;
    };

    const username = typeof body?.username === 'string' ? body.username : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const rawRole = typeof body?.role === 'string' ? body.role.toLowerCase() : '';

    if (rawRole !== 'admin' && rawRole !== 'member') {
      return NextResponse.json(
        { ok: false, error: 'ระดับสิทธิ์ต้องเป็น Admin หรือ Member เท่านั้น' },
        { status: 400 }
      );
    }

    const user = await createUser({
      username,
      password,
      role: rawRole as UserRole,
    });

    try {
      await saveUserFinancialData(
        user.username,
        createEmptyUserSnapshot(user.username)
      );
    } catch {
      // If initial snapshot seed fails transiently, GET /api/family-data still serves a fresh snapshot
    }

    return NextResponse.json({ ok: true, user }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error ? err.message : 'ไม่สามารถสร้างผู้ใช้งานใหม่ได้',
      },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const authResult = await requireAdminSession(req);
  if ('errorResponse' in authResult) {
    return authResult.errorResponse;
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      username?: unknown;
    };
    const username =
      typeof body?.username === 'string'
        ? body.username
        : req.nextUrl.searchParams.get('username') || '';

    const removed = await deleteUser(username, authResult.session.username);
    await deleteUserFinancialData(removed.username).catch(() => {
      // Ignore transient cleanup error after user account is removed
    });

    return NextResponse.json({ ok: true, user: removed });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'ไม่สามารถลบบัญชีผู้ใช้งานได้';
    const status = msg.startsWith('ไม่พบชื่อผู้ใช้') ? 404 : 400;
    return NextResponse.json({ ok: false, error: msg }, { status });
  }
}
