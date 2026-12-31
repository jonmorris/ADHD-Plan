import { describe, expect, it } from 'vitest'
import { parseBackup } from './backup'

describe('parseBackup', () => {
  it('reads a backup, including one from before plans and settings were saved', () => {
    const backup = {
      tasks: [{ id: 't', title: 'T', start: '2026-10-01', repeat: { kind: 'none' } }],
      log: { '2026-10-01': { t: 0.5 } },
      pages: [],
    }
    expect(parseBackup(JSON.stringify(backup, null, 2))).toEqual(backup)
  })

  it('rejects anything else', () => {
    expect(parseBackup('not json')).toBeUndefined()
    expect(parseBackup('null')).toBeUndefined()
    expect(parseBackup('{"tasks": []}')).toBeUndefined()
    expect(parseBackup('{"tasks": [], "log": []}')).toBeUndefined()
  })
})
