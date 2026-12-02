import { initialState, transition } from './state.ts';
import type { Action, State } from './state.ts';

const key = 'progress';
const storeName = 'state';

function decode(value: unknown): State {
  if (value === undefined) return initialState();
  if (typeof value === 'object' && value !== null && 'schema' in value && value.schema === 1
    && 'revision' in value && Number.isSafeInteger(value.revision) && 'name' in value
    && 'attempts' in value && Array.isArray(value.attempts) && 'review' in value && Array.isArray(value.review)
    && 'completions' in value && Array.isArray(value.completions)) return value as State;
  throw new Error('Versión de progreso incompatible');
}

export function openProgress(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const appPath = new URL(import.meta.env.BASE_URL, document.baseURI).pathname;
    const request = indexedDB.open('dinomate:' + appPath, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('El progreso está abierto en otra versión'));
  });
}

export function loadProgress(db: IDBDatabase): Promise<State> {
  return new Promise((resolve, reject) => {
    const request = db.transaction(storeName, 'readonly').objectStore(storeName).get(key);
    request.onsuccess = () => {
      try { resolve(decode(request.result)); } catch (error) { reject(error); }
    };
    request.onerror = () => reject(request.error);
  });
}

export function saveAction(db: IDBDatabase, action: Action, revision: number): Promise<{ state: State; applied: boolean }> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const request = store.get(key);
    let result: { state: State; applied: boolean };
    let failure: unknown;
    request.onsuccess = () => {
      try {
        const current = decode(request.result);
        const next = transition(current, action, revision);
        result = { state: next, applied: next !== current };
        if (result.applied) store.put(next, key);
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(failure ?? tx.error ?? new Error('No se pudo guardar'));
  });
}
