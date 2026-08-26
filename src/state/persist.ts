// Lightweight localStorage persistence for AppState.
// Bump STORAGE_VERSION whenever the shape of persisted data changes in a
// way that would break older saved data — mismatched versions are discarded
// so the app falls back to fresh mock data instead of crashing.

const STORAGE_KEY = 'empire-hq:state'
const STORAGE_VERSION = 2

export interface PersistedShape<T> {
  version: number
  idCounter: number
  data: T
}

const hasLocalStorage = (): boolean => {
  try {
    return typeof window !== 'undefined' && !!window.localStorage
  } catch {
    return false
  }
}

export function loadPersisted<T>(): { data: T; idCounter: number } | null {
  if (!hasLocalStorage()) return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PersistedShape<T>
    if (!parsed || parsed.version !== STORAGE_VERSION || !parsed.data) return null
    return { data: parsed.data, idCounter: parsed.idCounter || 0 }
  } catch {
    // Corrupted or unreadable — ignore and start fresh.
    return null
  }
}

export function savePersisted<T>(data: T, idCounter: number): void {
  if (!hasLocalStorage()) return
  try {
    const payload: PersistedShape<T> = { version: STORAGE_VERSION, idCounter, data }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // Quota exceeded / private browsing — fail silently, app still works in-memory.
  }
}

export function clearPersisted(): void {
  if (!hasLocalStorage()) return
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}
