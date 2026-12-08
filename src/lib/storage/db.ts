import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { EditorSettings, Project, ProjectSnapshot } from '../../types/ide';

interface CodeLabDB extends DBSchema {
  projects: {
    key: string;
    value: Project;
    indexes: { 'by-updated': number };
  };
  snapshots: {
    key: string;
    value: ProjectSnapshot;
    indexes: { 'by-project': string };
  };
  settings: {
    key: string;
    value: { id: string; data: EditorSettings };
  };
}

const DB_NAME = 'codelab_ai_db';
const DB_VERSION = 1;

export const DEFAULT_SETTINGS: EditorSettings = {
  theme: 'dark',
  editorEngine: 'codemirror',
  fontSize: 14,
  tabSize: 2,
  wordWrap: false,
  lineNumbers: true,
  autoRun: true,
  autoRunDelayMs: 450,
  autoSave: true,
  formatOnSave: false,
};

let dbPromise: Promise<IDBPDatabase<CodeLabDB>> | null = null;

function isIndexedDBAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

async function getDB(): Promise<IDBPDatabase<CodeLabDB> | null> {
  if (!isIndexedDBAvailable()) return null;
  if (!dbPromise) {
    dbPromise = openDB<CodeLabDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('projects')) {
          const projectStore = db.createObjectStore('projects', { keyPath: 'id' });
          projectStore.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('snapshots')) {
          const snapStore = db.createObjectStore('snapshots', { keyPath: 'id' });
          snapStore.createIndex('by-project', 'projectId');
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function listProjects(): Promise<Project[]> {
  const db = await getDB();
  if (!db) return [];
  const all = await db.getAll('projects');
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getProject(id: string): Promise<Project | undefined> {
  const db = await getDB();
  if (!db) return undefined;
  return db.get('projects', id);
}

export async function saveProject(project: Project): Promise<void> {
  const db = await getDB();
  if (!db) return;
  await db.put('projects', project);
}

export async function deleteProject(id: string): Promise<void> {
  const db = await getDB();
  if (!db) return;
  const tx = db.transaction(['projects', 'snapshots'], 'readwrite');
  await tx.objectStore('projects').delete(id);
  const snapIndex = tx.objectStore('snapshots').index('by-project');
  const keys = await snapIndex.getAllKeys(id);
  for (const key of keys) {
    await tx.objectStore('snapshots').delete(key);
  }
  await tx.done;
}

export async function saveSnapshot(snapshot: ProjectSnapshot): Promise<void> {
  const db = await getDB();
  if (!db) return;
  await db.put('snapshots', snapshot);
  // Keep at most 15 snapshots per project
  const existing = await listSnapshots(snapshot.projectId);
  if (existing.length > 15) {
    const toDelete = existing.slice(15);
    const tx = db.transaction('snapshots', 'readwrite');
    for (const old of toDelete) {
      await tx.store.delete(old.id);
    }
    await tx.done;
  }
}

export async function listSnapshots(projectId: string): Promise<ProjectSnapshot[]> {
  const db = await getDB();
  if (!db) return [];
  const items = await db.getAllFromIndex('snapshots', 'by-project', projectId);
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function loadSettings(): Promise<EditorSettings> {
  const db = await getDB();
  if (!db) return DEFAULT_SETTINGS;
  const record = await db.get('settings', 'user_settings');
  return record ? { ...DEFAULT_SETTINGS, ...record.data } : DEFAULT_SETTINGS;
}

export async function saveSettings(settings: EditorSettings): Promise<void> {
  const db = await getDB();
  if (!db) return;
  await db.put('settings', { id: 'user_settings', data: settings });
}
