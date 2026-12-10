import { NextRequest, NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  SessionPayload,
  verifySessionToken,
} from '@/lib/auth';
import { getUserByUsername } from '@/lib/userStore';

export async function requireAdminSession(
  req: NextRequest
): Promise<{ session: SessionPayload } | { errorResponse: NextResponse }> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (!session) {
    return {
      errorResponse: NextResponse.json(
        { ok: false, error: 'Unauthorized' },
        { status: 401 }
      ),
    };
  }

  if (session.role !== 'admin') {
    return {
      errorResponse: NextResponse.json(
        { ok: false, error: 'Forbidden: Admin only' },
        { status: 403 }
      ),
    };
  }

  const currentUserRecord = await getUserByUsername(session.username);
  if (!currentUserRecord || currentUserRecord.role !== 'admin') {
    return {
      errorResponse: NextResponse.json(
        { ok: false, error: 'Forbidden: Admin only' },
        { status: 403 }
      ),
    };
  }

  return { session };
}
