const DB_NAME = 'PastilleritoFilesDB';
const DB_VERSION = 2;
const STORE_FILES = 'clinicalFiles';
const STORE_ALARM_AUDIO = 'alarmAudio';
const CUSTOM_ALARM_AUDIO_ID = 'custom_alarm_audio';
const INTERNAL_FOLDER_KEY = 'pastillerito_internal_folder_v2';

export const DEFAULT_INTERNAL_FOLDER = 'adjuntos';

export interface StoredFileRecord {
  id: string;
  blob: Blob;
  fileName: string;
  filePath: string;
  mimeType: string;
  size: number;
  savedAt: string;
}

export interface StoredAlarmAudioRecord {
  id: string;
  sourceType?: 'file' | 'url';
  blob?: Blob;
  sourceUrl?: string;
  fileName: string;
  mimeType: string;
  size: number;
  savedAt: string;
}

export function getInternalFolderPath(): string {
  try {
    const saved = localStorage.getItem(INTERNAL_FOLDER_KEY);
    if (saved && saved.trim().length > 0) {
      return saved.trim().replace(/[\\/]+$/, '');
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_INTERNAL_FOLDER;
}

export function setInternalFolderPath(folderPath: string): string {
  const cleaned = folderPath.trim().replace(/[\\/]+$/, '') || DEFAULT_INTERNAL_FOLDER;
  try {
    localStorage.setItem(INTERNAL_FOLDER_KEY, cleaned);
  } catch {
    // Ignore storage access errors
  }
  return cleaned;
}

export function buildInternalArchivePath(fileName: string, folderOverride?: string, relativeSubPath?: string): string {
  const base = (folderOverride ?? getInternalFolderPath()).trim().replace(/[\\/]+$/, '') || DEFAULT_INTERNAL_FOLDER;
  const sep = base.includes('\\') ? '\\' : '/';
  if (relativeSubPath && relativeSubPath.trim().length > 0) {
    const cleanRel = base.includes('\\')
      ? relativeSubPath.replace(/\//g, '\\').replace(/^[\\/]+/, '')
      : relativeSubPath.replace(/\\/g, '/').replace(/^[\\/]+/, '');
    return `${base}${sep}${cleanRel}`;
  }
  return `${base}${sep}${fileName}`;
}

async function getOpfsInternalDir(create = true): Promise<FileSystemDirectoryHandle | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) {
      return null;
    }
    const root = await navigator.storage.getDirectory();
    const parts = getInternalFolderPath()
      .split(/[\\/]/)
      .map((s) => s.trim())
      .filter(Boolean);
    let current = root;
    for (const part of parts) {
      current = await current.getDirectoryHandle(part, {create});
    }
    return current;
  } catch {
    return null;
  }
}

async function saveToOpfsFolder(id: string, fileName: string, blob: Blob): Promise<void> {
  try {
    const dir = await getOpfsInternalDir(true);
    if (!dir) return;
    const safeName = `${id}__${fileName.replace(/[/\\?%*:|"<>]/g, '_')}`;
    const handle = await dir.getFileHandle(safeName, {create: true});
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
  } catch {
    // OPFS is a best-effort mirror alongside IndexedDB
  }
}

async function readFromOpfsFolder(id: string): Promise<Blob | null> {
  try {
    const dir = await getOpfsInternalDir(false);
    if (!dir) return null;
    const dirEntries = (dir as unknown as AsyncIterable<[string, FileSystemHandle]>);
    for await (const [name, handle] of dirEntries) {
      if (handle.kind === 'file' && name.startsWith(`${id}__`)) {
        const fileHandle = handle as FileSystemFileHandle;
        return await fileHandle.getFile();
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function deleteFromOpfsFolder(id: string): Promise<void> {
  try {
    const dir = await getOpfsInternalDir(false);
    if (!dir) return;
    const dirEntries = (dir as unknown as AsyncIterable<[string, FileSystemHandle]>);
    for await (const [name] of dirEntries) {
      if (name.startsWith(`${id}__`)) {
        await dir.removeEntry(name);
      }
    }
  } catch {
    // Ignore OPFS cleanup failures
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no está disponible en este navegador.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES, {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains(STORE_ALARM_AUDIO)) {
        db.createObjectStore(STORE_ALARM_AUDIO, {keyPath: 'id'});
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Error abriendo IndexedDB'));
  });
}

export async function saveAttachmentBlob(
  id: string,
  blob: Blob,
  metadata: {fileName: string; filePath: string; mimeType: string; size: number}
): Promise<void> {
  // Ensure internal OPFS folder exists and mirror file there
  await saveToOpfsFolder(id, metadata.fileName, blob);

  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    const store = tx.objectStore(STORE_FILES);
    const record: StoredFileRecord = {
      id,
      blob,
      fileName: metadata.fileName,
      filePath: metadata.filePath,
      mimeType: metadata.mimeType || blob.type || 'application/octet-stream',
      size: metadata.size || blob.size,
      savedAt: new Date().toISOString(),
    };
    store.put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('No se pudo guardar el archivo en almacenamiento local.'));
    };
  });
}

export async function getAttachmentRecord(id: string): Promise<StoredFileRecord | null> {
  const db = await openDatabase();
  const idbRecord = await new Promise<StoredFileRecord | null>((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readonly');
    const store = tx.objectStore(STORE_FILES);
    const req = store.get(id);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as StoredFileRecord | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Error leyendo archivo adjunto.'));
    };
  });

  if (idbRecord) return idbRecord;

  const opfsBlob = await readFromOpfsFolder(id);
  if (opfsBlob) {
    return {
      id,
      blob: opfsBlob,
      fileName: opfsBlob instanceof File ? opfsBlob.name : 'archivo',
      filePath: buildInternalArchivePath('archivo'),
      mimeType: opfsBlob.type || 'application/octet-stream',
      size: opfsBlob.size,
      savedAt: new Date().toISOString(),
    };
  }
  return null;
}

export async function deleteAttachmentBlob(id: string): Promise<void> {
  await deleteFromOpfsFolder(id);

  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    const store = tx.objectStore(STORE_FILES);
    store.delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('No se pudo eliminar el archivo adjunto.'));
    };
  });
}

export async function getAllAttachmentBlobs(): Promise<
  Record<string, {mimeType: string; fileName: string; dataUrl: string}>
> {
  const db = await openDatabase();
  const records: StoredFileRecord[] = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readonly');
    const store = tx.objectStore(STORE_FILES);
    const req = store.getAll();
    req.onsuccess = () => {
      db.close();
      resolve((req.result as StoredFileRecord[]) ?? []);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Error exportando archivos adjuntos.'));
    };
  });

  const out: Record<string, {mimeType: string; fileName: string; dataUrl: string}> = {};
  for (const rec of records) {
    try {
      const dataUrl = await blobToDataUrl(rec.blob);
      out[rec.id] = {
        mimeType: rec.mimeType,
        fileName: rec.fileName,
        dataUrl,
      };
    } catch {
      // Skip unreadable blob during backup
    }
  }
  return out;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Error leyendo archivo'));
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value < 10 && idx > 0 ? value.toFixed(1) : Math.round(value)} ${units[idx]}`;
}

export async function saveCustomAlarmAudio(
  blob: Blob,
  fileName: string,
  mimeType: string,
  id?: string
): Promise<StoredAlarmAudioRecord> {
  const db = await openDatabase();
  const trackId = id || `track_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const record: StoredAlarmAudioRecord = {
    id: trackId,
    sourceType: 'file',
    blob,
    fileName,
    mimeType: mimeType || blob.type || 'audio/mpeg',
    size: blob.size,
    savedAt: new Date().toISOString(),
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ALARM_AUDIO, 'readwrite');
    const store = tx.objectStore(STORE_ALARM_AUDIO);
    store.put(record);
    tx.oncomplete = () => {
      db.close();
      resolve(record);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('No se pudo guardar el audio de alarma.'));
    };
  });
}

export async function saveCustomAlarmUrl(
  sourceUrl: string,
  fileName: string
): Promise<StoredAlarmAudioRecord> {
  const db = await openDatabase();
  const trackId = `url_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const record: StoredAlarmAudioRecord = {
    id: trackId,
    sourceType: 'url',
    sourceUrl,
    fileName,
    mimeType: 'audio/mpeg',
    size: 0,
    savedAt: new Date().toISOString(),
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ALARM_AUDIO, 'readwrite');
    const store = tx.objectStore(STORE_ALARM_AUDIO);
    store.put(record);
    tx.oncomplete = () => {
      db.close();
      resolve(record);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('No se pudo guardar el enlace MP3.'));
    };
  });
}

export async function listCustomAlarmAudios(): Promise<StoredAlarmAudioRecord[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ALARM_AUDIO, 'readonly');
    const store = tx.objectStore(STORE_ALARM_AUDIO);
    const req = store.getAll();
    req.onsuccess = () => {
      db.close();
      const rows = (req.result as StoredAlarmAudioRecord[] | undefined) ?? [];
      resolve(rows.sort((a, b) => b.savedAt.localeCompare(a.savedAt)));
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('No se pudo leer la lista de música guardada.'));
    };
  });
}

export async function getCustomAlarmAudio(id?: string): Promise<StoredAlarmAudioRecord | null> {
  const db = await openDatabase();
  const lookupId = id || CUSTOM_ALARM_AUDIO_ID;
  const direct = await new Promise<StoredAlarmAudioRecord | null>((resolve, reject) => {
    const tx = db.transaction(STORE_ALARM_AUDIO, 'readonly');
    const store = tx.objectStore(STORE_ALARM_AUDIO);
    const req = store.get(lookupId);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as StoredAlarmAudioRecord | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('No se pudo leer el audio personalizado.'));
    };
  });
  if (direct) return direct;
  if (id) return null;
  const all = await listCustomAlarmAudios();
  return all[0] ?? null;
}

export async function deleteCustomAlarmAudio(id?: string): Promise<void> {
  const db = await openDatabase();
  const targetId = id || CUSTOM_ALARM_AUDIO_ID;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ALARM_AUDIO, 'readwrite');
    const store = tx.objectStore(STORE_ALARM_AUDIO);
    store.delete(targetId);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('No se pudo eliminar el audio personalizado.'));
    };
  });
}


