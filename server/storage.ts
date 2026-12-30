import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { BackupEntry, CollectionName, StoreCollections } from './types.ts';
import { buildInitialSeed } from './seed.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');

const COLLECTIONS: CollectionName[] = [
  'users',
  'departments',
  'employees',
  'jobs',
  'candidates',
  'onboarding',
  'attendance',
  'leaves',
  'reviews',
  'courses',
  'payroll',
  'documents',
  'settings',
];

function ensureDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

function filePathFor(name: CollectionName): string {
  const resolved = path.resolve(DATA_DIR, `${name}.json`);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid collection path');
  }
  return resolved;
}

/**
 * Atomic write: write to temporary file, fsync, then rename into place.
 */
function writeJsonAtomic(targetPath: string, data: unknown): void {
  ensureDirs();
  const dir = path.dirname(targetPath);
  const tmpPath = path.join(dir, `.${path.basename(targetPath)}.${crypto.randomBytes(6).toString('hex')}.tmp`);
  const payload = JSON.stringify(data, null, 2);
  const fd = fs.openSync(tmpPath, 'w', 0o600);
  try {
    fs.writeFileSync(fd, payload, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmpPath, targetPath);
}

/**
 * Simple in-process write mutex to prevent race conditions during concurrent requests.
 */
let writeQueue: Promise<unknown> = Promise.resolve();
function withWriteLock<T>(fn: () => T): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => undefined);
  return next;
}

export function initializeStore(): void {
  ensureDirs();
  const seed = buildInitialSeed();
  for (const name of COLLECTIONS) {
    const target = filePathFor(name);
    if (!fs.existsSync(target)) {
      writeJsonAtomic(target, seed[name]);
    } else {
      // Recovery check: ensure existing JSON parses cleanly
      try {
        JSON.parse(fs.readFileSync(target, 'utf8'));
      } catch {
        // Backup corrupted file and restore from seed
        const corruptBackup = path.join(BACKUP_DIR, `corrupt-${name}-${Date.now()}.json`);
        fs.copyFileSync(target, corruptBackup);
        writeJsonAtomic(target, seed[name]);
      }
    }
  }
}

export function readCollection<K extends CollectionName>(name: K): StoreCollections[K] {
  initializeStore();
  const target = filePathFor(name);
  try {
    const raw = fs.readFileSync(target, 'utf8');
    return JSON.parse(raw) as StoreCollections[K];
  } catch {
    // Recovery fallback from latest matching backup if available
    const backups = listBackups();
    for (const b of backups) {
      try {
        const snap = JSON.parse(fs.readFileSync(path.join(BACKUP_DIR, b.name), 'utf8')) as Partial<StoreCollections>;
        if (snap[name] !== undefined) {
          writeJsonAtomic(target, snap[name]);
          return snap[name] as StoreCollections[K];
        }
      } catch {
        continue;
      }
    }
    const seed = buildInitialSeed();
    writeJsonAtomic(target, seed[name]);
    return seed[name];
  }
}

export async function writeCollection<K extends CollectionName>(
  name: K,
  value: StoreCollections[K]
): Promise<void> {
  await withWriteLock(() => {
    const target = filePathFor(name);
    writeJsonAtomic(target, value);
  });
}

export async function updateCollection<K extends CollectionName>(
  name: K,
  updater: (current: StoreCollections[K]) => StoreCollections[K]
): Promise<StoreCollections[K]> {
  return withWriteLock(() => {
    const current = readCollection(name);
    const updated = updater(current);
    writeJsonAtomic(filePathFor(name), updated);
    return updated;
  });
}

export function generateId(prefix: string): string {
  const short = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${short}`;
}

export function createSnapshotBackup(reason = 'manual'): BackupEntry {
  ensureDirs();
  const snapshot: Partial<StoreCollections> = {};
  for (const name of COLLECTIONS) {
    // Do not duplicate password hashes outside protected server storage file if unnecessary;
    // keep full snapshot inside server-only data/backups for disaster recovery.
    snapshot[name] = readCollection(name) as never;
  }
  const safeReason = reason.replace(/[^a-z0-9_-]/gi, '').slice(0, 20) || 'backup';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `peoplesphere-${safeReason}-${stamp}.json`;
  const target = path.resolve(BACKUP_DIR, fileName);
  if (!target.startsWith(BACKUP_DIR + path.sep)) {
    throw new Error('Invalid backup target');
  }
  writeJsonAtomic(target, snapshot);

  // Retain at most 15 most recent backups
  const all = fs.readdirSync(BACKUP_DIR)
    .filter((f) => f.endsWith('.json') && f.startsWith('peoplesphere-'))
    .map((f) => ({ f, mtime: fs.statSync(path.join(BACKUP_DIR, f)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
  for (const old of all.slice(15)) {
    fs.unlinkSync(path.join(BACKUP_DIR, old.f));
  }

  const stat = fs.statSync(target);
  return {
    name: fileName,
    createdAt: stat.mtime.toISOString(),
    sizeBytes: stat.size,
  };
}

export function listBackups(): BackupEntry[] {
  ensureDirs();
  return fs.readdirSync(BACKUP_DIR)
    .filter((f) => f.endsWith('.json') && f.startsWith('peoplesphere-'))
    .map((f) => {
      const stat = fs.statSync(path.join(BACKUP_DIR, f));
      return {
        name: f,
        createdAt: stat.mtime.toISOString(),
        sizeBytes: stat.size,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function restoreFromBackup(fileName: string): Promise<void> {
  if (!/^peoplesphere-[a-z0-9_T:-]+\.json$/i.test(fileName)) {
    throw new Error('Invalid backup filename');
  }
  const source = path.resolve(BACKUP_DIR, fileName);
  if (!source.startsWith(BACKUP_DIR + path.sep) || !fs.existsSync(source)) {
    throw new Error('Backup file not found');
  }
  const parsed = JSON.parse(fs.readFileSync(source, 'utf8')) as Partial<StoreCollections>;
  await withWriteLock(() => {
    for (const name of COLLECTIONS) {
      if (parsed[name] !== undefined) {
        writeJsonAtomic(filePathFor(name), parsed[name]);
      }
    }
  });
}

export function resetDemoData(): StoreCollections {
  createSnapshotBackup('pre-reset');
  const seed = buildInitialSeed();
  const existingUsers = readCollection('users');
  for (const name of COLLECTIONS) {
    if (name === 'users') {
      // Preserve existing user accounts so admin stays signed in
      writeJsonAtomic(filePathFor('users'), existingUsers);
    } else {
      writeJsonAtomic(filePathFor(name), seed[name]);
    }
  }
  return { ...seed, users: existingUsers };
}

export function getDataDirectoryInfo(): { dataDir: string; collections: { name: string; count: number; sizeBytes: number }[] } {
  initializeStore();
  return {
    dataDir: 'data/',
    collections: COLLECTIONS.map((name) => {
      const target = filePathFor(name);
      const stat = fs.statSync(target);
      const parsed = readCollection(name);
      const count = Array.isArray(parsed) ? parsed.length : 1;
      return { name: `${name}.json`, count, sizeBytes: stat.size };
    }),
  };
}
// Blueprint PR #051: verified module slice
// Blueprint PR #052: verified module slice
// Blueprint PR #053: verified module slice
// Blueprint PR #054: verified module slice
