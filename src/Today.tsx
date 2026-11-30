import { useRef, useState } from 'preact/hooks'
import { useBack } from './back'
import { hiddenByBacklog, inBacklog, type Backlog } from './backlog'
import { addDays, fromDateKey, weekNumber } from './dates'
import { groupOf, sections, sortGroups, sourceOf } from './groups'
import {
  credit,
  DISMISSED,
  dayStats,
  describeRepeat,
  isDueOn,
  nextState,
  oneAtATime,
  byPriority,
  PRIORITY_LABELS,
  sortTasks,
  stateOn,
  type Log,
  type State,
  type Task,
} from './tasks'
import { dayProgress, dollars, usd, valueOf, weekProgress, type Tracking } from './money'
import { MoveButtons } from './MoveButtons'
import { itemIndex, projectProgress, swapItems, type Plan } from './plans'
import { carryOver, doNextOn, MAX_PRIORITIES, toggleDoNext, togglePriority, type DoNext, type Focus, type Priorities } from './priorities'
import { remindersOn, toggleDismissed, type Dismissed, type Reminder, type ReminderType } from './reminders'
import { TaskForm } from './TaskForm'

// Groups dropped for a day: droppedGroups[date] = the groups (and the undone tasks set aside)
export type DroppedGroups = Record<string, { group: string; ids: string[] }[]>

type Props = {
  // Focus shows just the day's reminders and priorities, for doing; Plan shows everything, for planning
  view: 'focus' | 'plan'
  tasks: Task[]
  plans: Plan[]
  savePlans: (plans: Plan[]) => void
  tracking: Tracking
  reminders: Reminder[]
  dismissed: Dismissed
  priorities: Priorities
  focus: Focus
  doNext: DoNext
  log: Log
  order: string[]
  groupOrder: string[]
  collapsed: string[]
  today: string
  saveTasks: (tasks: Task[]) => void
  saveLog: (log: Log) => void
  saveOrder: (order: string[]) => void
  saveGroupOrder: (order: string[]) => void
  saveCollapsed: (groups: string[]) => void
  saveReminders: (reminders: Reminder[]) => void
  saveDismissed: (dismissed: Dismissed) => void
  savePriorities: (priorities: Priorities) => void
  saveDoNext: (doNext: DoNext) => void
  backlog: Backlog
  droppedGroups: DroppedGroups
  saveDroppedGroups: (droppedGroups: DroppedGroups) => void
}

const LABELS: Record<State, string> = { [-1]: 'Marked not done', 0: 'Not done', 0.5: 'Half done', 1: 'Done' }
const CHECK_CLASS: Record<State, string> = { [-1]: 'sx', 0: 's0', 0.5: 's1', 1: 's2' }

// Arrow to the next day, for deferring a one-off task
const DEFER = (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path
      d="M5 12h12M12 6l6 6-6 6M21 5v14"
      fill="none"
      stroke="currentColor"
      stroke-width="2.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
)

const CLOSE = (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
  </svg>
)

// Curved arrow back, for restoring a dismissed reminder
const RESTORE = (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path
      d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"
      fill="none"
      stroke="currentColor"
      stroke-width="2.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
)

// Broom, for clearing done tasks out of the focus list
const SWEEP = (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path
      d="M19 3l-7 7M9 9l6 6M9 9c-3 1-5 3-6 7l2 1 1-2 1 2 2-1 1-2 1 2 3-1c1-3 0-5-1-6"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
)

// Keys in `collapsed` for the reminders, priorities and ungrouped sections (can't clash with a group name)
const REMINDERS = '\u0000reminders'
const PRIORITIES = '\u0000priorities'
const UNGROUPED = '\u0000ungrouped'

// Icons shown in place of a checkbox for each type of reminder
const REMINDER_ICONS: Record<ReminderType, preact.JSX.Element> = {
  reminder: (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path
        d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  ),
  event: (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path
        d="M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  ),
  // Fork and knife
  meal: (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path
        d="M6 3v6a2 2 0 0 0 4 0V3M8 3v18M17 21V3c-2 1-3 4-3 7 0 2 1 3 3 3"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  ),
}

function dayLabel(date: string, today: string) {
  if (date === today) return 'Today'
  if (date === addDays(today, -1)) return 'Yesterday'
  if (date === addDays(today, 1)) return 'Tomorrow'
  return fromDateKey(date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
}

export function Today({
  view,
  tasks,
  plans,
  savePlans,
  tracking,
  reminders,
  dismissed,
  priorities,
  focus,
  doNext,
  log,
  order,
  groupOrder,
  collapsed,
  today,
  saveTasks,
  saveLog,
  saveOrder,
  saveGroupOrder,
  saveCollapsed,
  saveReminders,
  saveDismissed,
  savePriorities,
  saveDoNext,
  backlog,
  droppedGroups,
  saveDroppedGroups,
}: Props) {
  const [date, setDate] = useState(today)
  const [editing, setEditing] = useState<Task>()
  const [editingReminder, setEditingReminder] = useState(false)
  const [reordering, setReordering] = useState(false)
  const [trayOpen, setTrayOpen] = useState(false)
  const [droppedTrayOpen, setDroppedTrayOpen] = useState(false)
  // Sequential groups opened up to show the tasks still waiting their turn
  const [showAllOf, setShowAllOf] = useState<string[]>([])
  useBack(!!editing, () => setEditing(undefined))

  // A plan's tasks follow the plan's own order (Today's reorders change the plan), so the
  // saved order only holds the rest
  const index = itemIndex(plans)
  const ownOrder = (ids: string[]) => ids.filter((id) => !tasks.some((t) => t.id === id && index(t) !== undefined))
  // High-priority one-off tasks first, then the saved order
  const sorted = byPriority(sortTasks(tasks, ownOrder(order), index))
  const dueAll = sorted.filter((t) => isDueOn(t, date, log, today))
  // With the backlog on, only the first few of your own one-off tasks show; the rest wait, and
  // don't count toward the day
  const backlogged = hiddenByBacklog(dueAll, backlog)
  const due = dueAll.filter((t) => !backlogged.has(t.id))
  const counted = backlogged.size ? tasks.filter((t) => !backlogged.has(t.id)) : tasks
  // Groups dropped for the day are off the list (their done tasks stay done)
  const droppedToday = droppedGroups[date] ?? []
  const daySections = sections(due, groupOrder).filter((s) => !droppedToday.some((d) => d.group === s.group))
  const namedSections = daySections.filter((s) => s.group)
  const allGroups = sortGroups(
    tasks.filter((t) => !t.removedOn).map(groupOf),
    groupOrder,
  )
  const { done, due: dueCount } = dayStats(counted, log, date, today)
  const money = tracking === 'dollars' ? dollars(counted, plans, log, date, today) : undefined
  const future = date > today
  const dayReminders = remindersOn(reminders, dismissed, date)
  const remindersCollapsed = collapsed.includes(REMINDERS)
  // Unfinished priorities (and the do-next task) carry over to the next day: your own tasks and
  // project tasks do; tasks from a routine plan don't (they come round again anyway)
  const dropsOut = (id: string, day: string) => {
    const t = tasks.find((t) => t.id === id)
    const plan = t?.plan && plans.find((p) => p.id === t.plan)
    return !t || (!!plan && !plan.project) || stateOn(t, day, log) === 1
  }
  const dayPriorities = carryOver(priorities, date, dropsOut)
  const dayDoNext = doNextOn(doNext, date, dropsOut)
  // The focus list: priorities (up to three, or any number), or (by default) a single task to do next
  const top3 = focus !== 'doNext'
  const maxPriorities = focus === 'top3' ? MAX_PRIORITIES : Infinity
  const focusIds = top3 ? dayPriorities : dayDoNext ? [dayDoNext] : []
  const focusTasks = focusIds.flatMap((id) => due.filter((t) => t.id === id))
  const prioritiesCollapsed = collapsed.includes(PRIORITIES)
  const [priorityNote, setPriorityNote] = useState('')

  function setState(task: Task, state: State) {
    saveLog({ ...log, [date]: { ...log[date], [task.id]: state } })
  }

  // Press and hold a checkbox to mark it ✗ (not done); hold again to clear it.
  const holdTimer = useRef<number>()

  // Press and hold a group's heading to drop the whole group for the day: its undone tasks are set
  // aside (like a deferred task, counting neither way) and it moves to the Dropped tray.
  const groupHeld = useRef(false)

  function startGroupHold(group: string, list: Task[]) {
    groupHeld.current = false
    holdTimer.current = window.setTimeout(() => {
      groupHeld.current = true
      const ids = list.filter((t) => stateOn(t, date, log) !== 1).map((t) => t.id)
      saveLog({ ...log, [date]: { ...log[date], ...Object.fromEntries(ids.map((id) => [id, DISMISSED])) } })
      saveDroppedGroups({ ...droppedGroups, [date]: [...droppedToday, { group, ids }] })
    }, 500)
  }

  function restoreGroup(group: string) {
    const entry = droppedToday.find((d) => d.group === group)
    const day = { ...log[date] }
    for (const id of entry?.ids ?? []) if (day[id] === DISMISSED) delete day[id]
    saveLog({ ...log, [date]: day })
    saveDroppedGroups({ ...droppedGroups, [date]: droppedToday.filter((d) => d.group !== group) })
  }
  const held = useRef(false)

  function startHold(task: Task) {
    held.current = false
    holdTimer.current = window.setTimeout(() => {
      held.current = true
      setState(task, stateOn(task, date, log) === -1 ? 0 : -1)
    }, 500)
  }

  // Press and hold a task's name to put it in the focus list (do next, or a priority); hold again to drop it.
  const titleHeld = useRef(false)

  function startPriorityHold(task: Task) {
    titleHeld.current = false
    holdTimer.current = window.setTimeout(() => {
      titleHeld.current = true
      if (!top3) return saveDoNext(toggleDoNext(doNext, date, task.id, dayDoNext))
      const next = togglePriority(priorities, date, task.id, dayPriorities, maxPriorities)
      if (next) return savePriorities(next)
      setPriorityNote(`You already have ${MAX_PRIORITIES} priorities. Hold one to remove it first.`)
      window.setTimeout(() => setPriorityNote(''), 4000)
    }, 500)
  }

  // Tapping a task's name opens its action bar in place (one at a time); tap again to close it.
  // Keyed by list too, since a task can show in the focus list and its group.
  const [openRow, setOpenRow] = useState<string>()

  function openTask(key: string) {
    if (titleHeld.current) return void (titleHeld.current = false)
    setOpenRow(openRow === key ? undefined : key)
  }

  // An action from the bar, which then closes
  function act(fn: () => void) {
    fn()
    setOpenRow(undefined)
  }

  function tap(task: Task) {
    if (held.current) return void (held.current = false)
    setState(task, nextState(stateOn(task, date, log), !!task.allowHalf))
  }

  function save(task: Task, asReminder: boolean, reminderType: ReminderType, persistent: boolean, atStart: boolean) {
    if (asReminder) {
      const { id, title, notes, start, repeat, end } = task
      const type = reminderType === 'reminder' ? undefined : reminderType
      const reminder: Reminder = { id, title, notes, start, repeat, end, type, persistent: persistent || undefined }
      const known = reminders.some((r) => r.id === id)
      saveReminders(known ? reminders.map((r) => (r.id === id ? reminder : r)) : [...reminders, reminder])
      return setEditing(undefined)
    }
    const exists = tasks.some((t) => t.id === task.id)
    saveTasks(exists ? tasks.map((t) => (t.id === task.id ? task : t)) : [...tasks, task])
    // Your own new one-off tasks go where the form says (end by default); other new tasks go to the top
    if (!exists) saveOrder(inBacklog(task) && !atStart ? [...order, task.id] : [task.id, ...order])
    setEditing(undefined)
  }

  // Defer pushes a task to the next day. A one-off moves to the day after the one shown, as it
  // would overnight. A repeating task (in a plan that allows it) skips the day without counting
  // either way (see DISMISSED) and is back on its next day.
  const deferrable = (task: Task) =>
    task.repeat.kind === 'none' || plans.some((p) => p.dismissable && p.title === groupOf(task))

  function defer(task: Task) {
    if (task.repeat.kind !== 'none') return saveLog({ ...log, [date]: { ...log[date], [task.id]: DISMISSED } })
    saveTasks(tasks.map((t) => (t.id === task.id ? { ...t, start: addDays(date, 1) } : t)))
  }

  function remove(task: Task) {
    if (editingReminder) {
      if (!confirm(`Remove the reminder "${task.title}"?`)) return
      saveReminders(reminders.map((r) => (r.id === task.id ? { ...r, removedOn: today } : r)))
      return setEditing(undefined)
    }
    if (drop(task, 'Remove')) setEditing(undefined)
  }

  // Takes a task off the list from today on (Drop in its action bar, Remove in its form).
  // Its history stays.
  // Drop is for your own one-off tasks (unless switched off on the Backlog page) and for projects that
  // allow it. Tasks from routine plans are changed in Manage instead.
  function canDrop(task: Task): boolean {
    if (!task.plan) return task.repeat.kind === 'none' && !backlog.noDrop
    return !!plans.find((p) => p.id === task.plan && p.project && p.allowDrop)
  }

  function drop(task: Task, confirmVerb?: string): boolean {
    if (confirmVerb && !confirm(`${confirmVerb} "${task.title}"? It leaves your list from today. Its history stays in Analytics.`)) return false
    // A removed plan task stays removed if the plan is turned off and on again
    saveTasks(tasks.map((t) => (t.id === task.id ? { ...t, removedOn: today, dismissed: !!t.plan || undefined } : t)))
    return true
  }

  // Swap two items in a full ordering, so the order of everything not shown today is kept.
  function swap<T>(all: T[], a: T, b: T): T[] {
    const next = [...all]
    const i = next.indexOf(a)
    const j = next.indexOf(b)
    ;[next[i], next[j]] = [next[j], next[i]]
    return next
  }

  function moveTask(list: Task[], i: number, step: -1 | 1) {
    const [a, b] = [list[i], list[i + step]]
    const swapped = swapItems(plans, a, b)
    if (swapped) return savePlans(swapped)
    saveOrder(ownOrder(swap(sorted.map((t) => t.id), a.id, b.id)))
  }

  function moveGroup(index: number, step: -1 | 1) {
    saveGroupOrder(swap(allGroups, namedSections[index].group, namedSections[index + step].group))
  }

  function toggleCollapsed(group: string) {
    saveCollapsed(collapsed.includes(group) ? collapsed.filter((g) => g !== group) : [...collapsed, group])
  }

  function addTask() {
    setEditingReminder(false)
    setEditing({ id: crypto.randomUUID(), title: '', start: date, repeat: { kind: 'none' } })
  }

  // Takes the done tasks out of the focus list; they stay done in their home groups
  const focusDone = focusTasks.filter((t) => stateOn(t, date, log) === 1)
  function clearDone() {
    const done = focusDone.map((t) => t.id)
    if (top3) return savePriorities({ ...priorities, [date]: dayPriorities.filter((id) => !done.includes(id)) })
    saveDoNext({ ...doNext, [date]: '' })
  }

  // Priorities are reordered within the day's priority list, not in the home groups
  function movePriority(index: number, step: -1 | 1) {
    const ids = swap(dayPriorities, focusTasks[index].id, focusTasks[index + step].id)
    savePriorities({ ...priorities, [date]: ids })
  }

  // One task on the list. Priorities are copies of tasks from their home groups: the star marks
  // the home copy.
  function taskRow(t: Task, i: number, list: Task[], home: boolean) {
    const state = stateOn(t, date, log)
    const source = sourceOf(t)
    const rowKey = `${home ? 'list' : 'focus'}:${t.id}`
    const open = openRow === rowKey && !reordering
    return (
      <li
        key={t.id}
        class={`c-${t.repeat.kind}${state === 1 ? ' done' : state === -1 ? ' not-done' : ''}${open ? ' open' : ''}`}
      >
        <button
          role="checkbox"
          class={`check ${CHECK_CLASS[state]}`}
          aria-checked={state === 1 ? 'true' : state === 0.5 ? 'mixed' : 'false'}
          aria-label={`${t.title}: ${LABELS[state]}`}
          disabled={reordering || future}
          onClick={() => tap(t)}
          onPointerDown={() => startHold(t)}
          onPointerUp={() => clearTimeout(holdTimer.current)}
          onPointerLeave={() => clearTimeout(holdTimer.current)}
          onPointerCancel={() => clearTimeout(holdTimer.current)}
          onContextMenu={(e) => e.preventDefault()}
        />
        <button
          class="title"
          disabled={reordering}
          aria-expanded={open}
          onClick={() => openTask(rowKey)}
          onPointerDown={() => startPriorityHold(t)}
          onPointerUp={() => clearTimeout(holdTimer.current)}
          onPointerLeave={() => clearTimeout(holdTimer.current)}
          onPointerCancel={() => clearTimeout(holdTimer.current)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <span class="name">
            {home && focusIds.includes(t.id) && (
              <span class="star" aria-label="Priority">
                ★{' '}
              </span>
            )}
            {t.title}
          </span>
          <span class="repeat">
            {describeRepeat(t.repeat, t.start, t.end, t.periodic)}
            {t.priority && <span class={`tag priority-${t.priority}`}>{PRIORITY_LABELS[t.priority]}</span>}
            {/* Under its own group's heading the plan name would just repeat it */}
            {source && !(home && source === groupOf(t)) && <span class="tag">{source}</span>}
          </span>
          {t.notes && <span class="notes">{t.notes}</span>}
        </button>
        {money &&
          (state === -1 && t.penalty ? (
            <span class="value-pill penalty">−${t.penalty}</span>
          ) : (
            <span class="value-pill">${valueOf(t)}</span>
          ))}
        {open && (
          <div class="task-actions" role="group" aria-label={`${t.title} actions`}>
            {deferrable(t) && date >= today && state !== 1 && (
              <button onClick={() => act(() => defer(t))}>
                {DEFER} Defer
              </button>
            )}
            {!future && (
              <button class={state === -1 ? 'on' : ''} aria-pressed={state === -1} onClick={() => act(() => setState(t, state === -1 ? 0 : -1))}>
                ✕ Not done
              </button>
            )}
            {!future && t.allowHalf && (
              <button class={state === 0.5 ? 'on' : ''} aria-pressed={state === 0.5} onClick={() => act(() => setState(t, state === 0.5 ? 0 : 0.5))}>
                ½ Half done
              </button>
            )}
            <button onClick={() => act(() => setEditing(t))}>Edit</button>
            {canDrop(t) && (
              <button class="danger" onClick={() => act(() => drop(t))}>
                Drop
              </button>
            )}
          </div>
        )}
        {reordering && (home || top3) && (
          <MoveButtons
            label={t.title}
            first={i === 0}
            last={i === list.length - 1}
            move={(step) => (home ? moveTask(list, i, step) : movePriority(i, step))}
          />
        )}
      </li>
    )
  }

  return (
    <>
      <header class="today-header">
        <button class="day-step" aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}>
          ‹
        </button>
        <div class="day-title">
          <h1>{dayLabel(date, today)}</h1>
          <p class="date-line">
            {fromDateKey(date).toLocaleDateString(undefined, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}{' '}
            · Week {weekNumber(fromDateKey(date))}
          </p>
        </div>
        <button class="day-step" aria-label="Next day" onClick={() => setDate(addDays(date, 1))}>
          ›
        </button>
      </header>
      <p class="count">
        {/* Nothing can be done on a future day yet, so it shows just the way back */}
        {!future && (
          <>
            {money ? (
              <>
                <strong class="earned">{usd(money.earned)}</strong> of ${money.possible} earned
              </>
            ) : (
              `${done} of ${dueCount} done`
            )}
            {money && money.bonusPossible > 0 && ` · Bonuses $${money.bonusEarned} of $${money.bonusPossible}`}
          </>
        )}
        {date !== today && (
          <button class="link" onClick={() => setDate(today)}>
            Back to today
          </button>
        )}
      </p>

      {view === 'plan' && (
        <div class="list-tools">
          {!reordering && (
            <button class="primary add" onClick={addTask}>
              + Add task
            </button>
          )}
          {due.length > 1 && (
            <button class={reordering ? 'primary' : ''} onClick={() => setReordering(!reordering)}>
              {reordering ? 'Done' : 'Reorder'}
            </button>
          )}
        </div>
      )}

      <section class="reminders">
        <div class="group-head">
          <h2>
            <button
              class="group-toggle"
              aria-expanded={!remindersCollapsed}
              onClick={() => toggleCollapsed(REMINDERS)}
            >
              <span class="chevron" aria-hidden="true">
                {remindersCollapsed ? '▸' : '▾'}
              </span>
              Reminders
              <span class="group-count">{dayReminders.active.length}</span>
            </button>
          </h2>
        </div>
        <div hidden={remindersCollapsed}>
          {dayReminders.active.length === 0 && <p class="reminders-empty">No reminders</p>}
          <ul class="tasks">
            {dayReminders.active.map((r) => (
              <li key={r.id}>
                <span class="reminder-icon">{REMINDER_ICONS[r.type ?? 'reminder']}</span>
                <button
                  class="title"
                  onClick={() => {
                    setEditingReminder(true)
                    setEditing(r)
                  }}
                >
                  <span class="name">{r.title}</span>
                  {r.notes && <span class="notes">{r.notes}</span>}
                </button>
                <button
                  class="defer"
                  aria-label={`Dismiss ${r.title}`}
                  onClick={() => saveDismissed(toggleDismissed(dismissed, date, r.id))}
                >
                  {CLOSE}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section class="priorities">
        <div class="group-head">
          <h2>
            <button
              class="group-toggle"
              aria-expanded={!prioritiesCollapsed}
              onClick={() => toggleCollapsed(PRIORITIES)}
            >
              <span class="chevron" aria-hidden="true">
                {prioritiesCollapsed ? '▸' : '▾'}
              </span>
              {top3 ? 'Priorities' : 'Do next'}
              {top3 && (
                <span class="group-count">
                  {focusTasks.length}
                  {focus === 'top3' && `/${MAX_PRIORITIES}`}
                </span>
              )}
            </button>
          </h2>
          {focusDone.length > 0 && (
            <button class="cleanup" aria-label="Clear done tasks" title="Clear done tasks" onClick={clearDone}>
              {SWEEP}
            </button>
          )}
        </div>
        <div hidden={prioritiesCollapsed}>
          {priorityNote && (
            <p class="priority-note" role="status">
              {priorityNote}
            </p>
          )}
          {focusTasks.length === 0 && (
            <p class="reminders-empty">
              Press and hold a task{view === 'focus' && ' in Plan'}
              {top3 ? ' to make it a priority.' : ' to do it next.'}
            </p>
          )}
          <ul class="tasks">{focusTasks.map((t, i) => taskRow(t, i, focusTasks, false))}</ul>
        </div>
      </section>

      {view === 'plan' && due.length === 0 && (
        <p class="empty">
          {date === today
            ? 'Nothing on today. Add a task to get started.'
            : future
              ? 'Nothing planned for this day yet.'
              : 'Nothing was on this day.'}
        </p>
      )}

      {view === 'plan' && daySections.map((section) => {
        const g = namedSections.indexOf(section)
        // Tasks with no group get a "Tasks" heading so they don't look like part of Priorities
        const collapseKey = section.group || UNGROUPED
        const isCollapsed = collapsed.includes(collapseKey)
        const groupDone = section.tasks.reduce((sum, t) => sum + credit(stateOn(t, date, log)), 0)
        const projectPlan = plans.find((p) => p.project && p.title === section.group)
        const progress = projectPlan && projectProgress(projectPlan, tasks, log, date)
        // All the group's tasks, not just today's, so its weekly bonus can count the whole week
        const groupMoney = money && dollars(counted.filter((t) => groupOf(t) === section.group), plans, log, date, today)
        const dailyPlan = money && plans.find((p) => p.bonus && p.title === section.group)
        const day = dailyPlan && dayProgress(dailyPlan, tasks, log, date, today)
        const weeklyPlan = money && plans.find((p) => p.weeklyBonus && p.title === section.group)
        const week = weeklyPlan && weekProgress(weeklyPlan, tasks, log, date, today)
        const sequential = plans.some((p) => p.sequential && p.title === section.group)
        const showAll = showAllOf.includes(collapseKey)
        const shown = sequential && !reordering && !showAll ? oneAtATime(section.tasks, date, log) : section.tasks
        const hiddenCount = sequential && !reordering ? section.tasks.length - oneAtATime(section.tasks, date, log).length : 0
        return (
          <section key={section.group || '(none)'}>
            <div class="group-head">
              <h2>
                <button
                  class="group-toggle"
                  aria-expanded={!isCollapsed}
                  onClick={() => {
                    if (groupHeld.current) return void (groupHeld.current = false)
                    toggleCollapsed(collapseKey)
                  }}
                  onPointerDown={() => !reordering && startGroupHold(section.group, section.tasks)}
                  onPointerUp={() => clearTimeout(holdTimer.current)}
                  onPointerLeave={() => clearTimeout(holdTimer.current)}
                  onPointerCancel={() => clearTimeout(holdTimer.current)}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  <span class="chevron" aria-hidden="true">
                    {isCollapsed ? '▸' : '▾'}
                  </span>
                  {section.group || 'Tasks'}
                  <span class="group-end">
                    {dailyPlan && day && <span class="group-bonus">Day bonus ${dailyPlan.bonus}</span>}
                    {weeklyPlan && week && <span class="group-bonus">Week bonus ${weeklyPlan.weeklyBonus}</span>}
                    <span class="group-count">
                      {progress
                        ? `${progress.done}/${progress.total}`
                        : groupMoney
                          ? `${usd(groupMoney.earned)}/$${groupMoney.possible}`
                          : `${groupDone}/${section.tasks.length}`}
                    </span>
                  </span>
                </button>
              </h2>
              {reordering && section.group && (
                <MoveButtons
                  label={`group ${section.group}`}
                  first={g === 0}
                  last={g === namedSections.length - 1}
                  move={(step) => moveGroup(g, step)}
                />
              )}
            </div>
            <ul class="tasks" hidden={isCollapsed}>
              {shown.map((t, i) => taskRow(t, i, section.tasks, true))}
            </ul>
            {hiddenCount > 0 && !isCollapsed && (
              <button
                class="show-more"
                onClick={() =>
                  setShowAllOf(showAll ? showAllOf.filter((k) => k !== collapseKey) : [...showAllOf, collapseKey])
                }
              >
                {showAll ? 'Show less' : `Show ${hiddenCount} more`}
              </button>
            )}
            {!section.group && backlogged.size > 0 && !isCollapsed && (
              <p class="backlog-note">{backlogged.size} more waiting in your backlog</p>
            )}
          </section>
        )
      })}

      {view === 'plan' && droppedToday.length > 0 && (
        <section class="tray">
          <div class="group-head">
            <h2>
              <button class="group-toggle" aria-expanded={droppedTrayOpen} onClick={() => setDroppedTrayOpen(!droppedTrayOpen)}>
                <span class="chevron" aria-hidden="true">
                  {droppedTrayOpen ? '▾' : '▸'}
                </span>
                Dropped today
                <span class="group-count">{droppedToday.length}</span>
              </button>
            </h2>
          </div>
          <ul class="tasks dismissed-reminders" hidden={!droppedTrayOpen}>
            {droppedToday.map((d) => (
              <li key={d.group}>
                <span class="title">
                  <span class="name">{d.group || 'Tasks'}</span>
                </span>
                <button class="defer" aria-label={`Restore ${d.group || 'Tasks'}`} onClick={() => restoreGroup(d.group)}>
                  {RESTORE}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {dayReminders.dismissed.length > 0 && (
        <section class="tray">
          <div class="group-head">
            <h2>
              <button class="group-toggle" aria-expanded={trayOpen} onClick={() => setTrayOpen(!trayOpen)}>
                <span class="chevron" aria-hidden="true">
                  {trayOpen ? '▾' : '▸'}
                </span>
                Dismissed
                <span class="group-count">{dayReminders.dismissed.length}</span>
              </button>
            </h2>
          </div>
          <ul class="tasks dismissed-reminders" hidden={!trayOpen}>
            {dayReminders.dismissed.map((r) => (
              <li key={r.id}>
                <span class="reminder-icon">{REMINDER_ICONS[r.type ?? 'reminder']}</span>
                <span class="title">
                  <span class="name">{r.title}</span>
                  {r.notes && <span class="notes">{r.notes}</span>}
                </span>
                <button
                  class="defer"
                  aria-label={`Restore ${r.title}`}
                  onClick={() => saveDismissed(toggleDismissed(dismissed, date, r.id))}
                >
                  {RESTORE}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {editing && (
        <TaskForm
          task={editing}
          groups={sortGroups(
            // Every plan, on or off, plus any other groups (one entry per name, ignoring case)
            [...plans.map((p) => p.title), ...allGroups.filter((g) => !plans.some((p) => p.title.toLowerCase() === g.toLowerCase()))],
            groupOrder,
          )}
          isNew={!(editingReminder ? reminders : tasks).some((t) => t.id === editing.id)}
          isReminder={editingReminder}
          reminderType={editingReminder ? reminders.find((r) => r.id === editing.id)?.type : undefined}
          reminderPersistent={editingReminder && reminders.find((r) => r.id === editing.id)?.persistent}
          canBeReminder={!editingReminder && !tasks.some((t) => t.id === editing.id)}
          onSave={save}
          onRemove={() => remove(editing)}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  )
}
