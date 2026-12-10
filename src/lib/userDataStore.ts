import fs from 'node:fs/promises';
import path from 'node:path';
import {
  createEmptyUserSnapshot,
  createLegacyInitialSnapshot,
} from '@/data/familyInitialData';
import {
  getGoogleSheetsMode,
  loadFamilyDataFromGoogleSheets,
  readGoogleSheetsSettingsByPrefix,
  replaceGoogleSheetsSettingsByPrefix,
  saveFamilyDataToGoogleSheets,
} from '@/lib/googleSheets';
import { FamilyFinancialSnapshot, GoogleSheetsMode } from '@/types/finance';

const LEGACY_PRIMARY_USERNAME = (
  process.env.LEGACY_PRIMARY_USERNAME ||
  process.env.AUTH_USERNAME ||
  'kunyut'
)
  .trim()
  .toLowerCase();

const CHUNK_SIZE = 40_000;
const SNAPSHOTS_DIR = path.join(process.cwd(), '.data', 'snapshots');
const memorySnapshots = new Map<string, FamilyFinancialSnapshot>();

export function isLegacyPrimaryUser(username: string): boolean {
  return username.trim().toLowerCase() === LEGACY_PRIMARY_USERNAME;
}

function getUserSnapPrefix(username: string): string {
  return `user_snap:${username.trim().toLowerCase()}:`;
}

function getLocalSnapshotPath(username: string): string {
  const safeName =
    username
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '_') || 'user';
  return path.join(SNAPSHOTS_DIR, `${safeName}.json`);
}

async function readLocalSnapshot(
  username: string
): Promise<FamilyFinancialSnapshot | null> {
  const key = username.trim().toLowerCase();
  try {
    const raw = await fs.readFile(getLocalSnapshotPath(username), 'utf8');
    const parsed = JSON.parse(raw) as FamilyFinancialSnapshot;
    if (
      parsed &&
      Array.isArray(parsed.familyMembers) &&
      parsed.familyMembers.length > 0
    ) {
      memorySnapshots.set(key, parsed);
      return parsed;
    }
  } catch {
    // Ignore missing file or parse error
  }
  return memorySnapshots.get(key) ?? null;
}

async function writeLocalSnapshot(
  username: string,
  snapshot: FamilyFinancialSnapshot
): Promise<void> {
  const key = username.trim().toLowerCase();
  memorySnapshots.set(key, snapshot);
  try {
    await fs.mkdir(SNAPSHOTS_DIR, { recursive: true });
    await fs.writeFile(
      getLocalSnapshotPath(username),
      JSON.stringify(snapshot, null, 2),
      'utf8'
    );
  } catch {
    // Gracefully keep in-memory store if filesystem is read-only
  }
}

export async function loadUserFinancialData(username: string): Promise<{
  configured: boolean;
  mode: GoogleSheetsMode;
  hasData: boolean;
  snapshot: FamilyFinancialSnapshot;
}> {
  const mode = getGoogleSheetsMode();
  const configured = mode !== 'unconfigured';

  if (isLegacyPrimaryUser(username)) {
    if (configured) {
      const { snapshot } = await loadFamilyDataFromGoogleSheets();
      if (snapshot) {
        return { configured: true, mode, hasData: true, snapshot };
      }
      return {
        configured: true,
        mode,
        hasData: false,
        snapshot: createLegacyInitialSnapshot(),
      };
    }

    const local = await readLocalSnapshot(username);
    if (local) {
      return { configured: false, mode, hasData: true, snapshot: local };
    }
    return {
      configured: false,
      mode,
      hasData: false,
      snapshot: createLegacyInitialSnapshot(),
    };
  }

  if (configured) {
    const prefix = getUserSnapPrefix(username);
    const entries = await readGoogleSheetsSettingsByPrefix(prefix);
    if (entries.length > 0) {
      const sorted = [...entries].sort((a, b) => {
        const idxA = Number(a[0].slice(prefix.length)) || 0;
        const idxB = Number(b[0].slice(prefix.length)) || 0;
        return idxA - idxB;
      });
      const joined = sorted.map(([, v]) => v).join('');
      if (joined) {
        try {
          const parsed = JSON.parse(joined) as FamilyFinancialSnapshot;
          if (
            parsed &&
            Array.isArray(parsed.familyMembers) &&
            parsed.familyMembers.length > 0
          ) {
            return { configured: true, mode, hasData: true, snapshot: parsed };
          }
        } catch {
          // Fall through to empty snapshot if corrupted
        }
      }
    }

    return {
      configured: true,
      mode,
      hasData: false,
      snapshot: createEmptyUserSnapshot(username),
    };
  }

  const local = await readLocalSnapshot(username);
  if (local) {
    return { configured: false, mode, hasData: true, snapshot: local };
  }
  return {
    configured: false,
    mode,
    hasData: false,
    snapshot: createEmptyUserSnapshot(username),
  };
}

export async function saveUserFinancialData(
  username: string,
  snapshot: FamilyFinancialSnapshot
): Promise<{
  configured: boolean;
  mode: GoogleSheetsMode;
  updatedAt: string;
}> {
  const mode = getGoogleSheetsMode();
  const configured = mode !== 'unconfigured';
  const updatedAt = new Date().toISOString();
  const stamped: FamilyFinancialSnapshot = { ...snapshot, updatedAt };

  if (isLegacyPrimaryUser(username)) {
    if (configured) {
      await saveFamilyDataToGoogleSheets(stamped);
      return { configured: true, mode, updatedAt };
    }
    await writeLocalSnapshot(username, stamped);
    return { configured: false, mode, updatedAt };
  }

  if (configured) {
    const prefix = getUserSnapPrefix(username);
    const json = JSON.stringify(stamped);
    const chunks: Array<[string, string]> = [];
    for (let i = 0, idx = 0; i < json.length; i += CHUNK_SIZE, idx++) {
      chunks.push([`${prefix}${idx}`, json.slice(i, i + CHUNK_SIZE)]);
    }
    if (chunks.length === 0) {
      chunks.push([`${prefix}0`, '{}']);
    }
    await replaceGoogleSheetsSettingsByPrefix(prefix, chunks);
    return { configured: true, mode, updatedAt };
  }

  await writeLocalSnapshot(username, stamped);
  return { configured: false, mode, updatedAt };
}

export async function deleteUserFinancialData(username: string): Promise<void> {
  const key = username.trim().toLowerCase();
  if (!key) return;

  memorySnapshots.delete(key);
  await fs.unlink(getLocalSnapshotPath(username)).catch(() => {
    // Ignore missing local file or read-only filesystem
  });

  if (!isLegacyPrimaryUser(username) && getGoogleSheetsMode() !== 'unconfigured') {
    await replaceGoogleSheetsSettingsByPrefix(getUserSnapPrefix(username), []);
  }
}
