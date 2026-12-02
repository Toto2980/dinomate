import { initialState, transition } from './state.ts';
import type { Action, State } from './state.ts';
import { contentVersion } from './content.ts';

const key = 'progress';
const storeName = 'state';

export function decodeProgress(value: unknown): State {
  if (value === undefined) return initialState();
  if (typeof value !== 'object' || value === null || !('schema' in value)
      || !('revision' in value) || !Number.isSafeInteger(value.revision) || !('name' in value) || typeof value.name !== 'string'
      || !('audio' in value) || typeof value.audio !== 'boolean' || !('content' in value) || !Number.isSafeInteger(value.content)
      || !('diagnosticDone' in value) || typeof value.diagnosticDone !== 'boolean' || !('active' in value) || !('exploration' in value)
      || !('attempts' in value) || !Array.isArray(value.attempts) || !('review' in value) || !Array.isArray(value.review)
      || !('completions' in value) || !Array.isArray(value.completions)) throw new Error('Datos de progreso incompatibles');
  if (value.schema === 2 && 'introducedSkills' in value && Array.isArray(value.introducedSkills)
      && 'factorDiagnosticDone' in value && typeof value.factorDiagnosticDone === 'boolean'
      && 'factorExploration' in value) return value as State;
  if (value.schema !== 1) throw new Error('Versión de progreso incompatible');
  // Keep saved exercise snapshots and the revision of the previously committed action.
  const legacy = value as Omit<State, 'schema' | 'factorDiagnosticDone' | 'factorExploration' | 'introducedSkills'>;
  const practiced = legacy.attempts.filter(a => !a.exploration && a.actor === 'child' && !a.skipped);
  return { ...legacy, schema: 2, content: contentVersion, factorDiagnosticDone: false, factorExploration: null,
    introducedSkills: [...new Set(practiced.map(a => a.exercise.skill))] };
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
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const request = store.get(key);
    let result: State;
    let failure: unknown;
    request.onsuccess = () => {
      try {
        result = decodeProgress(request.result);
        if (request.result !== undefined && request.result !== result) store.put(result, key);
      } catch (error) { failure = error; tx.abort(); }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(failure ?? tx.error ?? new Error('No se pudo abrir el progreso'));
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
        const current = decodeProgress(request.result);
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
