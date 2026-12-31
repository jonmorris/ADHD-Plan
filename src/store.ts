import { useEffect, useState } from 'preact/hooks'
import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import { del, get, set } from 'idb-keyval'

// The phone can clear a web view's IndexedDB when storage runs low, so the
// native apps save to the platform's own app storage instead.
const native = Capacitor.isNativePlatform()

export async function load<T>(key: string): Promise<T | undefined> {
  if (!native) return get<T>(key)
  const { value } = await Preferences.get({ key })
  return value === null ? undefined : JSON.parse(value)
}

// Saving undefined clears the key, so it goes back to its default
export function store(key: string, value: unknown): Promise<void> {
  if (value === undefined) return native ? Preferences.remove({ key }) : del(key)
  return native ? Preferences.set({ key, value: JSON.stringify(value) }) : set(key, value)
}

// State saved on the device under `key`. Undefined until loaded.
export function usePersisted<T>(key: string, initial: T): [T | undefined, (next: T) => void] {
  const [value, setValue] = useState<T>()

  useEffect(() => {
    load<T>(key).then((saved) => setValue(saved ?? initial))
  }, [key])

  function save(next: T) {
    setValue(next)
    store(key, next)
  }

  return [value, save]
}
