import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth';
import { getUserByUsername } from '@/lib/userStore';

export const dynamic = 'force-dynamic';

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

  return NextResponse.json({
    ok: true,
    user: {
      username: existingUser.username,
      role: existingUser.role,
    },
  });
}
