import type {
  NaukriUpdaterConfig,
  NaukriUpdaterSnapshot,
  NaukriUpdaterStatus,
} from "../core/types";
import { STORAGE_KEYS } from "./storage";

const DEFAULT_CONFIG: NaukriUpdaterConfig = {
  enabled: false,
  hour: 9,
  minute: 0,
  mode: "headline",
};

const IDB_NAME = "autoapply_naukri_resume_db";
const IDB_VERSION = 1;
const IDB_STORE = "files";
const RESUME_RECORD_KEY = "primary_resume";

export interface StoredResumeFile {
  name: string;
  type: string;
  size: number;
  lastModified: number;
  buffer: ArrayBuffer;
}

export async function getNaukriUpdaterConfig(): Promise<NaukriUpdaterConfig> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.NAUKRI_UPDATER_CONFIG);
  const stored = result[STORAGE_KEYS.NAUKRI_UPDATER_CONFIG] as
    | Partial<NaukriUpdaterConfig>
    | undefined;
  return {
    ...DEFAULT_CONFIG,
    ...stored,
  };
}

export async function saveNaukriUpdaterConfig(
  patch: Partial<NaukriUpdaterConfig>
): Promise<NaukriUpdaterConfig> {
  const current = await getNaukriUpdaterConfig();
  const next: NaukriUpdaterConfig = {
    ...current,
    ...patch,
    hour:
      typeof patch.hour === "number"
        ? Math.min(23, Math.max(0, Math.floor(patch.hour)))
        : current.hour,
    minute:
      typeof patch.minute === "number"
        ? Math.min(59, Math.max(0, Math.floor(patch.minute)))
        : current.minute,
  };
  await chrome.storage.local.set({ [STORAGE_KEYS.NAUKRI_UPDATER_CONFIG]: next });
  return next;
}

export async function getNaukriUpdaterStatus(): Promise<NaukriUpdaterStatus> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.NAUKRI_UPDATER_STATUS);
  return (
    (result[STORAGE_KEYS.NAUKRI_UPDATER_STATUS] as NaukriUpdaterStatus | undefined) ??
    {}
  );
}

export async function saveNaukriUpdaterStatus(
  patch: Partial<NaukriUpdaterStatus>
): Promise<NaukriUpdaterStatus> {
  const current = await getNaukriUpdaterStatus();
  const next: NaukriUpdaterStatus = {
    ...current,
    ...patch,
  };
  await chrome.storage.local.set({ [STORAGE_KEYS.NAUKRI_UPDATER_STATUS]: next });
  return next;
}

export async function getNaukriUpdaterSnapshot(): Promise<NaukriUpdaterSnapshot> {
  const [config, status] = await Promise.all([
    getNaukriUpdaterConfig(),
    getNaukriUpdaterStatus(),
  ]);
  return { config, status };
}

function openResumeDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, IDB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Failed to open IndexedDB"));
  });
}

async function writeResumeRecordToIdb(
  record: StoredResumeFile
): Promise<NaukriUpdaterConfig> {
  const db = await openResumeDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      store.put(record, RESUME_RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("Failed to save resume file"));
    });
  } finally {
    db.close();
  }

  const current = await getNaukriUpdaterConfig();
  return saveNaukriUpdaterConfig({
    resumeFileName: record.name,
    resumeFileSize: record.size,
    resumeUploadedAt: new Date().toISOString(),
    mode: current.mode === "headline" ? "both" : current.mode,
  });
}

export async function saveResumeFileToIdb(file: File): Promise<NaukriUpdaterConfig> {
  const buffer = await file.arrayBuffer();
  return writeResumeRecordToIdb({
    name: file.name,
    type: file.type || "application/pdf",
    size: file.size,
    lastModified: file.lastModified || Date.now(),
    buffer,
  });
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const cleaned = base64.replace(/^data:application\/pdf;base64,/i, "");
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function saveResumeBase64ToIdb(params: {
  base64: string;
  fileName: string;
  mimeType?: string;
}): Promise<{ config: NaukriUpdaterConfig; buffer: ArrayBuffer }> {
  const buffer = base64ToArrayBuffer(params.base64);
  const config = await writeResumeRecordToIdb({
    name: params.fileName || "resume.pdf",
    type: params.mimeType || "application/pdf",
    size: buffer.byteLength,
    lastModified: Date.now(),
    buffer,
  });
  return { config, buffer };
}

export async function getStoredResumeFileFromIdb(): Promise<StoredResumeFile | null> {
  const db = await openResumeDb();
  try {
    return await new Promise<StoredResumeFile | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(RESUME_RECORD_KEY);
      req.onsuccess = () =>
        resolve((req.result as StoredResumeFile | undefined) ?? null);
      req.onerror = () =>
        reject(req.error ?? new Error("Failed to read stored resume file"));
    });
  } finally {
    db.close();
  }
}

export async function clearStoredResumeFileFromIdb(): Promise<NaukriUpdaterConfig> {
  const db = await openResumeDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      store.delete(RESUME_RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("Failed to delete stored resume file"));
    });
  } finally {
    db.close();
  }

  return saveNaukriUpdaterConfig({
    resumeFileName: undefined,
    resumeFileSize: undefined,
    resumeUploadedAt: undefined,
    mode: "headline",
  });
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 4096;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}
