import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { store } from './store'

// Everything the app saves, by its key in the store
const KEYS = [
  'tasks', 'log', 'pages', 'plans', 'reminders', 'dismissed', 'priorities', 'doNext', 'cashOuts', 'order',
  'groupOrder', 'droppedGroups', 'tracking', 'focus', 'backlog', 'collapsed', 'theme', 'accent',
] as const

export type Backup = Record<(typeof KEYS)[number], unknown>

export async function exportBackup(backup: Backup, today: string) {
  const name = `tasks-backup-${today}.json`
  const data = JSON.stringify(backup, null, 2)

  // Web views can't download files, so the native apps open the share sheet
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache, encoding: Encoding.UTF8 })
    // Rejects when the share sheet is closed without sharing, which is fine
    await Share.share({ files: [uri] }).catch(() => {})
    return
  }

  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

// Undefined if the text isn't one of our backups. Older backups don't have every key.
export function parseBackup(text: string): Partial<Backup> | undefined {
  try {
    const data = JSON.parse(text)
    if (Array.isArray(data.tasks) && data.log && typeof data.log === 'object' && !Array.isArray(data.log)) return data
  } catch {
    // Not JSON
  }
}

// Replaces everything saved; anything the backup doesn't have goes back to its default.
export async function restoreBackup(backup: Partial<Backup>) {
  await Promise.all(KEYS.map((key) => store(key, backup[key])))
}
