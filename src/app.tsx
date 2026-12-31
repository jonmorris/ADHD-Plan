import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { useEffect, useState } from 'preact/hooks'
import { Dashboard, Settings, type Accent, type Theme } from './Account'
import { Analytics } from './Analytics'
import { useBack } from './back'
import { exportBackup, parseBackup, restoreBackup } from './backup'
import { DEFAULT_BACKLOG, type Backlog } from './backlog'
import type { DroppedGroups } from './Today'
import { toDateKey } from './dates'
import type { CashOut, Tracking } from './money'
import { Playbook } from './Playbook'
import { onboardingPlan } from './onboarding'
import { adoptIntoPlans, enablePlan, seedPlans, type Plan } from './plans'
import type { DoNext, Focus, Priorities } from './priorities'
import type { Dismissed, Reminder } from './reminders'
import { load, usePersisted } from './store'
import type { Log, Task } from './tasks'
import { Today } from './Today'

// Focus is for doing, Plan for planning the day, Manage for the plans themselves and the app's settings
const TABS = { focus: 'Focus', plan: 'Plan', manage: 'Manage' }

export function App() {
  const [tab, setTab] = useState<keyof typeof TABS>('focus')
  // Back from another tab returns to Focus
  useBack(tab !== 'focus', () => setTab('focus'))
  // The full analytics page, opened from Manage's dashboard
  const [analyticsOpen, setAnalyticsOpen] = useState(false)
  useBack(analyticsOpen, () => setAnalyticsOpen(false))
  const [tasks, saveTasks] = usePersisted<Task[]>('tasks', [])
  const [log, saveLog] = usePersisted<Log>('log', {})
  // Notes pages from before Playbook pages were removed; kept so they stay in the backup
  const [pages] = usePersisted<unknown[]>('pages', [])
  const [order, saveOrder] = usePersisted<string[]>('order', [])
  const [groupOrder, saveGroupOrder] = usePersisted<string[]>('groupOrder', [])
  const [collapsed, saveCollapsed] = usePersisted<string[]>('collapsed', [])
  const [today, setToday] = useState(() => toDateKey(new Date()))
  // The app can stay open in the background overnight, so check the date when it's brought back
  useEffect(() => {
    const update = () => setToday(toDateKey(new Date()))
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  // The built-in plans, until the user's own copies are saved
  const [plans, savePlans] = usePersisted<Plan[]>('plans', seedPlans(today))
  const [tracking, saveTracking] = usePersisted<Tracking>('tracking', 'count')
  const [reminders, saveReminders] = usePersisted<Reminder[]>('reminders', [])
  const [dismissed, saveDismissed] = usePersisted<Dismissed>('dismissed', {})
  const [priorities, savePriorities] = usePersisted<Priorities>('priorities', {})
  const [focus, saveFocus] = usePersisted<Focus>('focus', 'doNext')
  const [doNext, saveDoNext] = usePersisted<DoNext>('doNext', {})
  const [cashOuts, saveCashOuts] = usePersisted<CashOut[]>('cashOuts', [])
  const [backlog, saveBacklog] = usePersisted<Backlog>('backlog', DEFAULT_BACKLOG)
  const [droppedGroups, saveDroppedGroups] = usePersisted<DroppedGroups>('droppedGroups', {})
  const [theme, saveTheme] = usePersisted<Theme>('theme', 'system')
  useEffect(() => {
    if (theme === 'system' || !theme) delete document.documentElement.dataset.theme
    else document.documentElement.dataset.theme = theme
    // Keep the clock and battery icons readable over the picked theme
    if (Capacitor.isNativePlatform()) {
      const style = theme === 'light' ? SystemBarsStyle.Light : theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Default
      SystemBars.setStyle({ style })
    }
  }, [theme])
  const [accent, saveAccent] = usePersisted<Accent>('accent', 'blue')
  useEffect(() => {
    if (accent) document.documentElement.dataset.accent = accent
  }, [accent])

  // A fresh install starts with just the Getting started list, switched on. The built-in ones are kept for anyone already using the
  // app whose plans were never saved (they've been seeing them all along); saving makes that stick.
  useEffect(() => {
    if (!tasks || !log || !reminders) return
    load('plans').then((saved) => {
      if (saved !== undefined) return
      const inUse = tasks.length > 0 || Object.keys(log).length > 0 || reminders.length > 0
      if (inUse) return savePlans(seedPlans(today))
      const welcome = onboardingPlan(today)
      savePlans([welcome])
      saveTasks(enablePlan(welcome, tasks, today))
    })
  }, [!tasks || !log || !reminders])

  // Every group is a plan in Manage: tasks put in a group from Today join (or make) its plan
  useEffect(() => {
    if (!tasks || !plans) return
    const adopted = adoptIntoPlans(plans, tasks)
    if (!adopted) return
    savePlans(adopted.plans)
    saveTasks(adopted.tasks)
  }, [tasks, plans])

  if (!tasks || !log || !pages || !order || !groupOrder || !collapsed || !plans || !tracking || !reminders || !dismissed || !priorities || !theme || !focus || !doNext || !cashOuts || !backlog || !droppedGroups || !accent) return null

  async function importData(e: Event) {
    const input = e.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return
    const backup = parseBackup(await file.text())
    input.value = '' // so picking the same file again still counts as a change
    if (!backup) return alert("That file isn't a backup from this app.")
    if (!confirm('Replace everything in the app with this backup?')) return
    await restoreBackup(backup)
    location.reload()
  }

  const account = { tasks, plans, log, today, cashOuts, saveCashOuts, tracking, saveTracking, focus, saveFocus, theme, saveTheme, accent, saveAccent }

  return (
    <>
      <main>
        {(tab === 'focus' || tab === 'plan') && (
          <Today
            key={`${tab} ${today}`}
            view={tab}
            tasks={tasks}
            plans={plans}
            savePlans={savePlans}
            tracking={tracking}
            reminders={reminders}
            dismissed={dismissed}
            priorities={priorities}
            focus={focus}
            doNext={doNext}
            log={log}
            order={order}
            groupOrder={groupOrder}
            collapsed={collapsed}
            today={today}
            saveTasks={saveTasks}
            saveLog={saveLog}
            saveOrder={saveOrder}
            saveGroupOrder={saveGroupOrder}
            saveCollapsed={saveCollapsed}
            saveReminders={saveReminders}
            saveDismissed={saveDismissed}
            savePriorities={savePriorities}
            saveDoNext={saveDoNext}
            backlog={backlog}
            droppedGroups={droppedGroups}
            saveDroppedGroups={saveDroppedGroups}
          />
        )}
        {tab === 'manage' && analyticsOpen && (
          <article class="page">
            <div class="page-bar">
              <button onClick={() => setAnalyticsOpen(false)}>‹ Manage</button>
            </div>
            <Analytics tasks={tasks} plans={plans} log={log} today={today} cashOuts={cashOuts} saveCashOuts={saveCashOuts} />
          </article>
        )}
        {tab === 'manage' && !analyticsOpen && (
          <Playbook
            top={<Dashboard {...account} onViewAll={() => (setAnalyticsOpen(true), window.scrollTo(0, 0))} />}
            bottom={
              <>
                <Settings {...account} />
                <div class="backup">
                  <button onClick={() => exportBackup({ tasks, log, pages, plans, reminders, dismissed, priorities, doNext, cashOuts, order, groupOrder, droppedGroups, tracking, focus, backlog, collapsed, theme, accent }, today)}>
                    Export backup
                  </button>
                  <label class="button">
                    Import backup
                    <input type="file" accept=".json,application/json" onChange={importData} />
                  </label>
                </div>
                <p class="version">Version {__BUILD__}</p>
              </>
            }
            plans={plans}
            savePlans={savePlans}
            order={order}
            saveOrder={saveOrder}
            tracking={tracking}
            tasks={tasks}
            log={log}
            backlog={backlog}
            saveBacklog={saveBacklog}
            saveTasks={saveTasks} today={today} />
        )}
      </main>

      <nav class="tabs">
        {Object.entries(TABS).map(([key, label]) => (
          <button
            class={tab === key ? 'on' : ''}
            aria-current={tab === key ? 'page' : undefined}
            onClick={() => setTab(key as keyof typeof TABS)}
          >
            {label}
          </button>
        ))}
      </nav>
    </>
  )
}
