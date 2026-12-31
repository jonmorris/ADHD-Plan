# Decisions

The reasoning behind decisions, one section each, newest at the bottom. Index: [DECISION-LOG.md](DECISION-LOG.md).
Deferred work lives in [TODO.md](../TODO.md). Most earlier decisions have their why only in git history
(commit messages and pull request descriptions); add a section here when one is revisited.

## Ship from main on a green build

The owner asked for pull requests to be merged automatically once they're approved. The CI build (tests,
then a production build) is the gate: a pull request merges when it passes, and main deploys to GitHub
Pages on its own.

## Plan options set in Edit, shown as chips

The owner wanted a plan's options (Sequential, Deferrable, Project, bonuses) changed in the Edit flow, not
on the plan's page, but still visible there. The page shows only the options that are on, as small chips,
and nothing when none are.

## Reorders are permanent

Reordering on Today and in Manage both change the plan's own order, so there is one order and no "Reset to
default order". The owner asked that either reorder make a lasting change.

## Projects

Some groups are one-off projects: each task is done once and stays done until the whole project is. A
Project plan has one-time tasks only; the group heading on Today shows progress (e.g. 2/5) and the plan shows
Complete once every task is done. The owner chose the plan-level option in Manage over a group flag on Today.
At first ticked project tasks stayed on Today until the whole project was done; the owner reversed that on
23 November, so a ticked project task clears the next day like any other.

## Tap opens an action bar in place

Tapping a task used to open the edit form. The owner wanted quick actions (Defer, Not done, Half done, Edit)
and judged a modal too heavy, so a bar opens under the row instead. The → defer icon moved into the bar.

## Priorities carry over

Unfinished priorities (and the do-next task) roll into the next day until done, and an Unlimited option
joins Do next and Top 3. A day's own list, once changed, is kept as is. Only your own tasks and project
tasks carry over: the owner decided tasks from routine plans shouldn't, since they come round again
(22 November).

## Groups are plans

An empty, switched-off plan couldn't be picked on Today, so a second group was made with the same name in
different case, and it never appeared in Manage. Groups and plans are now one thing: every plan is offered
on Today, a group made on Today becomes a plan, and names are unique ignoring case.

## Drop a task from its action bar

The owner wanted a quick way to delete a task without opening its form. **Drop** joins the action bar: after
a confirm, the task leaves the list from today on, and its history stays (the same as Remove in the form).
It was first called Abandon; the owner chose Drop as the softer name. From 25 November Drop no longer asks
to confirm (owner's request); Remove in the form still does.

## Where Drop applies, and getting dropped tasks back

Drop was asked for to delete individual tasks, but it showed on every task, so dropping a recurring plan task
removed it for good and there was no way back (turning the plan off and on skipped it). The owner settled it
on 27 November: Drop is for your own one-off tasks (on by default, switch on the Backlog page) and for
projects that allow it (an "Allow Drop" option, off by default). Tasks from routine plans don't get Drop;
they're changed in Manage. A plan's page marks items whose task was dropped or removed as "Not on your list"
with an **Add back** button, which adds them again from today (the old task keeps its history).

## Drop a group for the day

Holding a group's heading on Today drops the whole group for that day: its undone tasks are set aside like a
deferred task (counting neither way), done ones stay done, and the group moves to a "Dropped today" tray where
it can be restored. It's back the next day. The owner chose hold (tap still collapses) and the tray for undo
(25 November).

## Backlog for your own one-off tasks

The owner wanted a cap on how many of their own one-off tasks Today shows. With the limit on, Today shows
the first few (in the saved order) and the rest wait in a Backlog page in Manage, where they can be added,
edited and reordered. A finished task keeps its place until the next day, when the next one moves up; new
tasks join the end of the line. It covers only the ungrouped tasks under "Tasks", not plan or project tasks,
and the switch and number live on the Backlog page (owner's choices, 22 November). Hidden tasks don't count
toward Today's totals; Analytics still counts every undone one-off as due.

New one-off tasks of your own go to the end of the list by default, with "Start of list" as a choice in the
form (owner's request, 22 November). Other new tasks still go to the top.

## Priority levels on one-off tasks

One-off tasks (your own and project tasks) can carry an optional priority: High, Medium or Low, with none
below Low (owner's request, 23 November). Higher priorities sort first on Today and in the Backlog, ahead of
the saved order, which still orders tasks within the same level; so the backlog's "first few" favours
high-priority tasks. Repeating tasks have no priority. Not to be confused with the Priorities focus list.

## A fresh install starts empty

The open question from TODO.md (what a new install starts with) is settled: no built-in plans (owner's
request, 25 November), just a **Getting started** list instead: a project, switched on, whose tasks are
examples that teach the app (tick, tap for actions, hold for Do next, hold for ✕, add a task, make a plan,
drop a group, theme, backup). Ticking them off completes it. Clean Mama, Morning routine, ADHD protection and Lifting stay in the code but are no
longer offered to new installs. Anyone already using the app keeps what they have: saved plans are untouched,
and someone with tasks, a log or reminders whose plans were never saved gets the built-in ones saved for good
on first load, since they've been seeing them all along.

## Decision log

Decisions are indexed one line each in DECISION-LOG.md. Pending entries are separate files in
`docs/decision-log/` because rows appended to the end of one table by parallel branches always conflict;
they are folded into the table on main.

## Focus, Plan, Manage

The owner split the app by purpose (30 November): **Focus** is for doing, **Plan** for planning and adding,
**Manage** for the plans themselves and the app's settings. Focus is new and the app opens on it: it shows
only the day's reminders and priorities (or Do next), and they work just as they do in Plan; there's no Add
or Reorder there, and a task becomes a priority by holding it in Plan. Plan is the old Today, unchanged, so
nothing was taken away. Account folded into Manage: the dashboard on top, then the Backlog and plans, then
settings, Export backup and the version. Export backup now includes the settings (tracking, focus, backlog,
collapsed groups, theme, accent), so a backup describes the whole app.

## Native apps from the same code

The owner asked for a native app on Android and iPhone (31 December). Capacitor wraps the existing Preact
app in a real app project for each (`android/`, `ios/`), rather than rewriting it in React Native or in
Kotlin and Swift: the screens and their tested logic carry over, and one codebase serves both phones and the
web app. The native apps keep their data in the platform's own app storage, because a phone can clear a web
view's IndexedDB when space runs low. The web app stays up. **Import backup**, new in Manage, is how data
moves from it to the native app: the two can't see each other's storage.

`npm run build:native` builds the app and copies it into both projects; open them in Android Studio or Xcode
to run them. CI builds both, and keeps an installable Android build on each run.

## Tasks, a general task manager

The owner asked for the ADHD framing to go (31 December), so the app is now called Tasks. The one built-in
plan written around ADHD is now Focus and energy, with its tasks reworded. Its id, and the web app's install
id, keep the old name because saved data and existing installs point to them; neither is ever shown. Plans
already saved on a device are the user's own and aren't renamed. Earlier entries in these docs keep the old name.
