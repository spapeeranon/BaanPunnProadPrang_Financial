'use client';

import React, { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

type UserRole = 'admin' | 'member';

interface AdminUserRow {
  username: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

interface ToastItem {
  id: number;
  message: string;
  isError?: boolean;
}

function formatThaiDateTime(iso: string): string {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return '-';
  return date.toLocaleString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminPage() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [currentUser, setCurrentUser] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Create User Form State
  const [newUsername, setNewUsername] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [showNewPassword, setShowNewPassword] = useState<boolean>(false);
  const [newRole, setNewRole] = useState<UserRole>('member');
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState<boolean>(false);

  // Reset Password Modal State
  const [resetTargetUser, setResetTargetUser] = useState<AdminUserRow | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState<string>('');
  const [resetPasswordConfirm, setResetPasswordConfirm] = useState<string>('');
  const [showResetPassword, setShowResetPassword] = useState<boolean>(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState<boolean>(false);

  // Remove Account Modal State
  const [removeTargetUser, setRemoveTargetUser] = useState<AdminUserRow | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState<boolean>(false);

  // Logout & Toasts
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, isError = false) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, isError }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      if (res.status === 403) {
        window.location.href = '/';
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        users?: AdminUserRow[];
        currentUser?: string;
        error?: string;
      };
      if (!res.ok || !data?.ok || !Array.isArray(data.users)) {
        throw new Error(data?.error || 'ไม่สามารถโหลดรายชื่อผู้ใช้งานได้');
      }
      setUsers(data.users);
      setCurrentUser(data.currentUser || '');
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'ไม่สามารถโหลดรายชื่อผู้ใช้งานได้'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const roleSummary = useMemo(() => {
    const admins = users.filter((u) => u.role === 'admin').length;
    const members = users.filter((u) => u.role === 'member').length;
    return { total: users.length, admins, members };
  }, [users]);

  const handleCreateUser = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCreateError(null);
    setIsCreating(true);

    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: newUsername,
          password: newPassword,
          role: newRole,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: AdminUserRow;
        error?: string;
      };

      if (!res.ok || !data?.ok || !data.user) {
        setCreateError(data?.error || 'ไม่สามารถสร้างผู้ใช้งานใหม่ได้');
        setIsCreating(false);
        return;
      }

      setNewUsername('');
      setNewPassword('');
      setNewRole('member');
      showToast(
        `สร้างบัญชี "${data.user.username}" (${data.user.role === 'admin' ? 'Admin' : 'Member'}) เรียบร้อยแล้ว`
      );
      await fetchUsers();
    } catch {
      setCreateError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsCreating(false);
    }
  };

  const openResetModal = (user: AdminUserRow) => {
    setResetTargetUser(user);
    setResetPasswordVal('');
    setResetPasswordConfirm('');
    setShowResetPassword(false);
    setResetError(null);
  };

  const handleResetPassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!resetTargetUser) return;

    if (resetPasswordVal.length < 4) {
      setResetError('รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร');
      return;
    }
    if (resetPasswordVal !== resetPasswordConfirm) {
      setResetError('รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }

    setResetError(null);
    setIsResetting(true);

    try {
      const res = await fetch('/api/admin/users/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: resetTargetUser.username,
          newPassword: resetPasswordVal,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: AdminUserRow;
        error?: string;
      };

      if (!res.ok || !data?.ok) {
        setResetError(data?.error || 'ไม่สามารถรีเซ็ตรหัสผ่านได้');
        setIsResetting(false);
        return;
      }

      const targetName = resetTargetUser.username;
      setResetTargetUser(null);
      showToast(`รีเซ็ตรหัสผ่านของ "${targetName}" เรียบร้อยแล้ว`);
      await fetchUsers();
    } catch {
      setResetError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsResetting(false);
    }
  };

  const openRemoveModal = (user: AdminUserRow) => {
    setRemoveTargetUser(user);
    setRemoveError(null);
  };

  const handleRemoveAccount = async () => {
    if (!removeTargetUser) return;
    setRemoveError(null);
    setIsRemoving(true);

    try {
      const res = await fetch('/api/admin/users', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: removeTargetUser.username }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data?.ok) {
        setRemoveError(data?.error || 'ไม่สามารถลบบัญชีผู้ใช้งานได้');
        setIsRemoving(false);
        return;
      }

      const targetName = removeTargetUser.username;
      setRemoveTargetUser(null);
      showToast(`ลบบัญชี "${targetName}" เรียบร้อยแล้ว`);
      await fetchUsers();
    } catch {
      setRemoveError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsRemoving(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      window.location.href = '/login';
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 antialiased pb-16">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center text-white shadow-md">
              <i className="fa-solid fa-user-shield text-lg" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold text-slate-900">
                  Admin Console — จัดการผู้ใช้งานระบบ
                </h1>
                {currentUser && (
                  <span className="text-[11px] bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-full font-semibold">
                    {currentUser} • Admin
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                สร้างบัญชีผู้ใช้ใหม่ กำหนดสิทธิ์ (Admin / Member) และรีเซ็ตรหัสผ่าน
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                window.location.href = '/';
              }}
              className="flex items-center gap-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition active:scale-95 cursor-pointer"
            >
              <i className="fa-solid fa-scale-balanced" />
              <span>ไปยังหน้าบริหารการเงิน</span>
            </button>
            <button
              type="button"
              disabled={isLoggingOut}
              onClick={handleLogout}
              className="flex items-center gap-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition active:scale-95 cursor-pointer disabled:opacity-60"
            >
              <i className="fa-solid fa-right-from-bracket" />
              <span>{isLoggingOut ? 'กำลังออก...' : 'ออกจากระบบ'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Create New User Form */}
        <section className="lg:col-span-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
            <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-100">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <i className="fa-solid fa-user-plus text-sm" />
              </div>
              <div>
                <h2 className="font-bold text-slate-900 text-base">สร้างผู้ใช้งานใหม่</h2>
                <p className="text-xs text-slate-500">
                  กำหนด Username, Password และระดับสิทธิ์ของบัญชี
                </p>
              </div>
            </div>

            {createError && (
              <div
                role="alert"
                className="mb-4 flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700"
              >
                <i className="fa-solid fa-circle-exclamation shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label
                  htmlFor="new-username"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  ชื่อผู้ใช้ (Username) *
                </label>
                <input
                  id="new-username"
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => {
                    setCreateError(null);
                    setNewUsername(e.target.value);
                  }}
                  placeholder="a-z, A-Z, 0-9, ., _, - (3-32 ตัว)"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                />
              </div>

              <div>
                <label
                  htmlFor="new-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  รหัสผ่าน (Password) *
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={4}
                    value={newPassword}
                    onChange={(e) => {
                      setCreateError(null);
                      setNewPassword(e.target.value);
                    }}
                    placeholder="อย่างน้อย 4 ตัวอักษร"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <i
                      className={`fa-solid ${
                        showNewPassword ? 'fa-eye-slash' : 'fa-eye'
                      } text-xs`}
                    />
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ระดับสิทธิ์ (Role) *
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setNewRole('member')}
                    className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition cursor-pointer ${
                      newRole === 'member'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-1 ring-emerald-500'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <i className="fa-solid fa-user text-sm shrink-0" />
                    <div>
                      <div className="text-xs font-bold">Member</div>
                      <div className="text-[11px] opacity-80">ใช้งานระบบการเงิน</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNewRole('admin')}
                    className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition cursor-pointer ${
                      newRole === 'admin'
                        ? 'bg-indigo-50 border-indigo-500 text-indigo-800 ring-1 ring-indigo-500'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <i className="fa-solid fa-shield-halved text-sm shrink-0" />
                    <div>
                      <div className="text-xs font-bold">Admin</div>
                      <div className="text-[11px] opacity-80">ผู้ดูแล + จัดการผู้ใช้</div>
                    </div>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isCreating}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-semibold text-sm py-2.5 px-4 rounded-xl shadow-sm transition active:scale-[0.99] cursor-pointer disabled:opacity-60"
              >
                {isCreating ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin" />
                    <span>กำลังสร้างบัญชี...</span>
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-plus" />
                    <span>สร้างผู้ใช้งาน</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </section>

        {/* Right: User Directory Table */}
        <section className="lg:col-span-7">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-bold text-slate-900 text-base">
                  รายชื่อผู้ใช้งานทั้งหมด
                </h2>
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  <span className="text-[11px] bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded-full font-medium">
                    ทั้งหมด {roleSummary.total} บัญชี
                  </span>
                  <span className="text-[11px] bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-full font-medium">
                    Admin {roleSummary.admins}
                  </span>
                  <span className="text-[11px] bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full font-medium">
                    Member {roleSummary.members}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={isLoading}
                onClick={fetchUsers}
                className="self-start sm:self-center flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer disabled:opacity-50"
              >
                <i className={`fa-solid fa-rotate ${isLoading ? 'fa-spin' : ''}`} />
                <span>รีเฟรช</span>
              </button>
            </div>

            {loadError && (
              <div className="m-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-700 flex items-center gap-2">
                <i className="fa-solid fa-circle-exclamation shrink-0" />
                <span>{loadError}</span>
              </div>
            )}

            {isLoading ? (
              <div className="p-10 text-center text-slate-500 text-sm">
                <i className="fa-solid fa-spinner fa-spin mr-2 text-indigo-600" />
                กำลังโหลดรายชื่อผู้ใช้งาน...
              </div>
            ) : users.length === 0 ? (
              <div className="p-10 text-center text-slate-500 text-sm">
                ยังไม่มีข้อมูลผู้ใช้งานในระบบ
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf =
                    currentUser &&
                    u.username.toLowerCase() === currentUser.toLowerCase();
                  return (
                    <div
                      key={u.username}
                      className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            u.role === 'admin'
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          <i
                            className={`fa-solid ${
                              u.role === 'admin' ? 'fa-shield-halved' : 'fa-user'
                            }`}
                          />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">
                              {u.username}
                            </span>
                            {isSelf && (
                              <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-semibold">
                                คุณ
                              </span>
                            )}
                            <span
                              className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold inline-flex items-center gap-1 ${
                                u.role === 'admin'
                                  ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}
                            >
                              <i
                                className={`fa-solid ${
                                  u.role === 'admin' ? 'fa-shield-halved' : 'fa-user'
                                } text-[10px]`}
                              />
                              {u.role === 'admin' ? 'Admin' : 'Member'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap gap-x-3">
                            <span>สร้างเมื่อ: {formatThaiDateTime(u.createdAt)}</span>
                            <span>อัปเดตล่าสุด: {formatThaiDateTime(u.updatedAt)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 self-end sm:self-center shrink-0">
                        <button
                          type="button"
                          onClick={() => openResetModal(u)}
                          className="flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition active:scale-95 cursor-pointer"
                        >
                          <i className="fa-solid fa-key text-[11px]" />
                          <span>Reset Password</span>
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(isSelf) || (u.role === 'admin' && roleSummary.admins <= 1)}
                          onClick={() => openRemoveModal(u)}
                          title={
                            isSelf
                              ? 'ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้'
                              : u.role === 'admin' && roleSummary.admins <= 1
                                ? 'ต้องมีบัญชี Admin อย่างน้อย 1 บัญชีในระบบ'
                                : `ลบบัญชี ${u.username}`
                          }
                          className="flex items-center gap-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition active:scale-95 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <i className="fa-solid fa-trash-can text-[11px]" />
                          <span>Remove Account</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Reset Password Modal */}
      {resetTargetUser && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-amber-50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center">
                  <i className="fa-solid fa-key text-sm" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-base">
                    รีเซ็ตรหัสผ่าน (Reset Password)
                  </h3>
                  <p className="text-xs text-slate-600">
                    บัญชีผู้ใช้: <b>{resetTargetUser.username}</b> (
                    {resetTargetUser.role === 'admin' ? 'Admin' : 'Member'})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetTargetUser(null)}
                aria-label="ปิดหน้าต่างรีเซ็ตรหัสผ่าน"
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <i className="fa-solid fa-xmark text-lg" />
              </button>
            </div>

            <form onSubmit={handleResetPassword} className="p-6 space-y-4">
              {resetError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-700"
                >
                  <i className="fa-solid fa-circle-exclamation shrink-0" />
                  <span>{resetError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="reset-password-new"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  รหัสผ่านใหม่ *
                </label>
                <div className="relative">
                  <input
                    id="reset-password-new"
                    type={showResetPassword ? 'text' : 'password'}
                    autoFocus
                    required
                    minLength={4}
                    value={resetPasswordVal}
                    onChange={(e) => {
                      setResetError(null);
                      setResetPasswordVal(e.target.value);
                    }}
                    placeholder="กรอกรหัสผ่านใหม่ (อย่างน้อย 4 ตัวอักษร)"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((prev) => !prev)}
                    aria-label={showResetPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <i
                      className={`fa-solid ${
                        showResetPassword ? 'fa-eye-slash' : 'fa-eye'
                      } text-xs`}
                    />
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reset-password-confirm"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  ยืนยันรหัสผ่านใหม่ *
                </label>
                <input
                  id="reset-password-confirm"
                  type={showResetPassword ? 'text' : 'password'}
                  required
                  minLength={4}
                  value={resetPasswordConfirm}
                  onChange={(e) => {
                    setResetError(null);
                    setResetPasswordConfirm(e.target.value);
                  }}
                  placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetTargetUser(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm cursor-pointer hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isResetting}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
                >
                  {isResetting ? (
                    <>
                      <i className="fa-solid fa-spinner fa-spin" />
                      <span>กำลังบันทึก...</span>
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-check" />
                      <span>บันทึกรหัสผ่านใหม่</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove Account Confirmation Modal */}
      {removeTargetUser && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-rose-50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center">
                  <i className="fa-solid fa-trash-can text-sm" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-base">
                    ยืนยันการลบบัญชี (Remove Account)
                  </h3>
                  <p className="text-xs text-slate-600">
                    บัญชีผู้ใช้: <b>{removeTargetUser.username}</b> (
                    {removeTargetUser.role === 'admin' ? 'Admin' : 'Member'})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRemoveTargetUser(null)}
                aria-label="ปิดหน้าต่างยืนยันการลบบัญชี"
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <i className="fa-solid fa-xmark text-lg" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {removeError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-700"
                >
                  <i className="fa-solid fa-circle-exclamation shrink-0" />
                  <span>{removeError}</span>
                </div>
              )}

              <p className="text-sm text-slate-700 leading-relaxed">
                คุณต้องการลบบัญชี <b>{removeTargetUser.username}</b> ใช่หรือไม่?
                เมื่อลบแล้วบัญชีนี้จะไม่สามารถเข้าสู่ระบบได้อีก และข้อมูลการเงินส่วนตัวของบัญชีนี้จะถูกลบออกทั้งหมด
              </p>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRemoveTargetUser(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm cursor-pointer hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={isRemoving}
                  onClick={handleRemoveAccount}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
                >
                  {isRemoving ? (
                    <>
                      <i className="fa-solid fa-spinner fa-spin" />
                      <span>กำลังลบบัญชี...</span>
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-trash-can" />
                      <span>ยืนยันลบบัญชี</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="fixed bottom-5 right-5 z-50 space-y-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-xl shadow-lg text-xs sm:text-sm font-medium flex items-center gap-2 border ${
              t.isError
                ? 'bg-rose-600 text-white border-rose-700'
                : 'bg-slate-900 text-white border-slate-800'
            }`}
          >
            <i
              className={`fa-solid ${
                t.isError ? 'fa-circle-exclamation' : 'fa-circle-check text-emerald-400'
              }`}
            />
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
