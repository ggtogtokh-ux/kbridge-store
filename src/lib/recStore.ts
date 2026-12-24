'use client';

/**
 * Recording pieces are written to the browser's disk (IndexedDB) as the live goes on, so a long live doesn't fill
 * the phone's memory and a closed tab or crash doesn't lose it: it can be saved later from Dashboard → Live.
 */
export type RecMeta = { id: string; title: string; mime: string; bytes: number; chunks: number; touched: number };

let dbp: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  return (dbp ??= new Promise<IDBDatabase>((res, rej) => {
    if (typeof indexedDB === 'undefined') { rej(new Error('no indexedDB')); return; }
    const r = indexedDB.open('kb-recordings', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('chunks'); r.result.createObjectStore('meta', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }).catch((e) => { dbp = null; throw e; }));
}
async function run<T>(mode: IDBTransactionMode, fn: (chunks: IDBObjectStore, meta: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  return new Promise((res, rej) => {
    const tx = db.transaction(['chunks', 'meta'], mode);
    const r = fn(tx.objectStore('chunks'), tx.objectStore('meta'));
    tx.oncomplete = () => res(r ? r.result : undefined);
    tx.onerror = tx.onabort = () => rej(tx.error);
  });
}
const range = (id: string) => IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]);

export const recStore = {
  add: (meta: RecMeta, n: number, blob: Blob) => run('readwrite', (c, m) => { c.put(blob, [meta.id, n]); m.put(meta); }),
  list: async () => (await run<RecMeta[]>('readonly', (_c, m) => m.getAll())) ?? [],
  chunk: (id: string, n: number) => run<Blob>('readonly', (c) => c.get([id, n])),
  async blob(meta: RecMeta): Promise<Blob | null> {
    const parts = (await run<Blob[]>('readonly', (c) => c.getAll(range(meta.id)))) ?? [];
    return parts.length ? new Blob(parts, { type: meta.mime || 'video/webm' }) : null;
  },
  remove: (id: string) => run('readwrite', (c, m) => { c.delete(range(id)); m.delete(id); }),
};
