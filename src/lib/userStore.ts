import fs from 'node:fs/promises';
import path from 'node:path';
import { hashPassword, UserRole, verifyPasswordHash } from '@/lib/auth';
import {
  getGoogleSheetsMode,
  readGoogleSheetsSetting,
  writeGoogleSheetsSetting,
} from '@/lib/googleSheets';

export interface StoredUser {
  username: string;
  role: UserRole;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  username: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

const SETTINGS_USERS_KEY = 'auth_users';
const LOCAL_USERS_FILE = path.join(process.cwd(), '.data', 'users.json');
const CACHE_TTL_MS = 15_000;
const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,32}$/;

let memoryUsersCache: { users: StoredUser[]; loadedAt: number } | null = null;

function toPublicUser(u: StoredUser): PublicUser {
  return {
    username: u.username,
    role: u.role,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

function normalizeStoredUsers(raw: unknown): StoredUser[] | null {
  if (!Array.isArray(raw)) return null;
  const valid: StoredUser[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<StoredUser>;
    if (
      typeof obj.username === 'string' &&
      obj.username.trim() &&
      (obj.role === 'admin' || obj.role === 'member') &&
      typeof obj.passwordHash === 'string' &&
      typeof obj.passwordSalt === 'string'
    ) {
      const now = new Date().toISOString();
      valid.push({
        username: obj.username.trim(),
        role: obj.role,
        passwordHash: obj.passwordHash,
        passwordSalt: obj.passwordSalt,
        createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : now,
        updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : now,
      });
    }
  }
  return valid.length > 0 ? valid : null;
}

async function buildSeedUsers(): Promise<StoredUser[]> {
  const now = new Date().toISOString();
  const adminUsername = (process.env.ADMIN_USERNAME || 'spapeeranon').trim();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Kunyut634';
  const memberUsername = (process.env.AUTH_USERNAME || 'kunyut').trim();
  const memberPassword = process.env.AUTH_PASSWORD || '9429';

  const adminHashed = await hashPassword(adminPassword);
  const seeded: StoredUser[] = [
    {
      username: adminUsername,
      role: 'admin',
      passwordHash: adminHashed.hash,
      passwordSalt: adminHashed.salt,
      createdAt: now,
      updatedAt: now,
    },
  ];

  if (memberUsername.toLowerCase() !== adminUsername.toLowerCase()) {
    const memberHashed = await hashPassword(memberPassword);
    seeded.push({
      username: memberUsername,
      role: 'member',
      passwordHash: memberHashed.hash,
      passwordSalt: memberHashed.salt,
      createdAt: now,
      updatedAt: now,
    });
  }

  return seeded;
}

async function readLocalUsersFile(): Promise<StoredUser[] | null> {
  try {
    const content = await fs.readFile(LOCAL_USERS_FILE, 'utf8');
    return normalizeStoredUsers(JSON.parse(content));
  } catch {
    return null;
  }
}

async function writeLocalUsersFile(users: StoredUser[]): Promise<void> {
  try {
    await fs.mkdir(path.dirname(LOCAL_USERS_FILE), { recursive: true });
    await fs.writeFile(LOCAL_USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
  } catch {
    // Gracefully keep in-memory cache if filesystem is read-only
  }
}

async function loadRawUsers(): Promise<StoredUser[]> {
  if (
    memoryUsersCache &&
    Date.now() - memoryUsersCache.loadedAt < CACHE_TTL_MS
  ) {
    return memoryUsersCache.users;
  }

  const mode = getGoogleSheetsMode();

  if (mode !== 'unconfigured') {
    try {
      const rawJson = await readGoogleSheetsSetting(SETTINGS_USERS_KEY);
      if (rawJson) {
        const parsed = normalizeStoredUsers(JSON.parse(rawJson));
        if (parsed) {
          memoryUsersCache = { users: parsed, loadedAt: Date.now() };
          return parsed;
        }
      }

      const seeded = await buildSeedUsers();
      await writeGoogleSheetsSetting(SETTINGS_USERS_KEY, JSON.stringify(seeded));
      memoryUsersCache = { users: seeded, loadedAt: Date.now() };
      return seeded;
    } catch {
      if (memoryUsersCache) {
        return memoryUsersCache.users;
      }
      const seeded = await buildSeedUsers();
      memoryUsersCache = { users: seeded, loadedAt: Date.now() };
      return seeded;
    }
  }

  const localUsers = await readLocalUsersFile();
  if (localUsers) {
    memoryUsersCache = { users: localUsers, loadedAt: Date.now() };
    return localUsers;
  }

  const seeded = await buildSeedUsers();
  await writeLocalUsersFile(seeded);
  memoryUsersCache = { users: seeded, loadedAt: Date.now() };
  return seeded;
}

async function saveRawUsers(users: StoredUser[]): Promise<void> {
  memoryUsersCache = { users, loadedAt: Date.now() };
  const mode = getGoogleSheetsMode();

  if (mode !== 'unconfigured') {
    await writeGoogleSheetsSetting(SETTINGS_USERS_KEY, JSON.stringify(users));
  } else {
    await writeLocalUsersFile(users);
  }
}

export async function listUsers(): Promise<PublicUser[]> {
  const users = await loadRawUsers();
  return [...users]
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
      return a.createdAt.localeCompare(b.createdAt);
    })
    .map(toPublicUser);
}

export async function getUserByUsername(
  username: string
): Promise<PublicUser | null> {
  const clean = username.trim().toLowerCase();
  if (!clean) return null;
  const users = await loadRawUsers();
  const found = users.find((u) => u.username.toLowerCase() === clean);
  return found ? toPublicUser(found) : null;
}

export async function authenticateUser(
  username: string,
  password: string
): Promise<PublicUser | null> {
  const clean = username.trim().toLowerCase();
  if (!clean || !password) return null;

  const users = await loadRawUsers();
  const found = users.find((u) => u.username.toLowerCase() === clean);
  if (!found) return null;

  const ok = await verifyPasswordHash(
    password,
    found.passwordSalt,
    found.passwordHash
  );
  return ok ? toPublicUser(found) : null;
}

export async function createUser(input: {
  username: string;
  password: string;
  role: UserRole;
}): Promise<PublicUser> {
  const cleanUsername = input.username.trim();
  const password = input.password;
  const role: UserRole = input.role === 'admin' ? 'admin' : 'member';

  if (!USERNAME_REGEX.test(cleanUsername)) {
    throw new Error(
      'Username ต้องมีความยาว 3-32 ตัวอักษร และใช้ได้เฉพาะ a-z, A-Z, 0-9, ., _, -'
    );
  }

  if (password.length < 4) {
    throw new Error('รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร');
  }

  const users = await loadRawUsers();
  const exists = users.some(
    (u) => u.username.toLowerCase() === cleanUsername.toLowerCase()
  );
  if (exists) {
    throw new Error(`ชื่อผู้ใช้ "${cleanUsername}" มีอยู่ในระบบแล้ว`);
  }

  const { hash, salt } = await hashPassword(password);
  const now = new Date().toISOString();
  const newUser: StoredUser = {
    username: cleanUsername,
    role,
    passwordHash: hash,
    passwordSalt: salt,
    createdAt: now,
    updatedAt: now,
  };

  await saveRawUsers([...users, newUser]);
  return toPublicUser(newUser);
}

export async function resetUserPassword(
  username: string,
  newPassword: string
): Promise<PublicUser> {
  const clean = username.trim();
  if (!clean) {
    throw new Error('กรุณาระบุชื่อผู้ใช้');
  }
  if (newPassword.length < 4) {
    throw new Error('รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร');
  }

  const users = await loadRawUsers();
  const idx = users.findIndex(
    (u) => u.username.toLowerCase() === clean.toLowerCase()
  );
  if (idx === -1) {
    throw new Error(`ไม่พบชื่อผู้ใช้ "${clean}"`);
  }

  const { hash, salt } = await hashPassword(newPassword);
  const updated: StoredUser = {
    ...users[idx],
    passwordHash: hash,
    passwordSalt: salt,
    updatedAt: new Date().toISOString(),
  };

  const nextUsers = [...users];
  nextUsers[idx] = updated;
  await saveRawUsers(nextUsers);
  return toPublicUser(updated);
}

export async function deleteUser(
  username: string,
  actorUsername: string
): Promise<PublicUser> {
  const clean = username.trim();
  if (!clean) {
    throw new Error('กรุณาระบุชื่อผู้ใช้');
  }

  const users = await loadRawUsers();
  const idx = users.findIndex(
    (u) => u.username.toLowerCase() === clean.toLowerCase()
  );
  if (idx === -1) {
    throw new Error(`ไม่พบชื่อผู้ใช้ "${clean}"`);
  }

  const target = users[idx];
  if (target.username.toLowerCase() === actorUsername.trim().toLowerCase()) {
    throw new Error('ไม่สามารถลบบัญชีที่กำลังใช้งานอยู่ได้');
  }

  if (target.role === 'admin') {
    const adminCount = users.filter((u) => u.role === 'admin').length;
    if (adminCount <= 1) {
      throw new Error('ต้องมีบัญชี Admin อย่างน้อย 1 บัญชีในระบบ');
    }
  }

  const nextUsers = users.filter((_, i) => i !== idx);
  await saveRawUsers(nextUsers);
  return toPublicUser(target);
}

export async function changeUserPassword(input: {
  username: string;
  oldPassword: string;
  newPassword: string;
}): Promise<PublicUser> {
  const cleanUsername = input.username.trim();
  const { oldPassword, newPassword } = input;

  if (!cleanUsername || !oldPassword) {
    throw new Error('กรุณากรอกชื่อผู้ใช้และรหัสผ่านเดิม');
  }
  if (newPassword.length < 4) {
    throw new Error('รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร');
  }
  if (newPassword === oldPassword) {
    throw new Error('รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม');
  }

  const users = await loadRawUsers();
  const idx = users.findIndex(
    (u) => u.username.toLowerCase() === cleanUsername.toLowerCase()
  );
  if (idx === -1) {
    throw new Error('ชื่อผู้ใช้หรือรหัสผ่านเดิมไม่ถูกต้อง');
  }

  const target = users[idx];
  const validOld = await verifyPasswordHash(
    oldPassword,
    target.passwordSalt,
    target.passwordHash
  );
  if (!validOld) {
    throw new Error('ชื่อผู้ใช้หรือรหัสผ่านเดิมไม่ถูกต้อง');
  }

  const { hash, salt } = await hashPassword(newPassword);
  const updated: StoredUser = {
    ...target,
    passwordHash: hash,
    passwordSalt: salt,
    updatedAt: new Date().toISOString(),
  };

  const nextUsers = [...users];
  nextUsers[idx] = updated;
  await saveRawUsers(nextUsers);
  return toPublicUser(updated);
}
