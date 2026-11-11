# Product requirements — `do`

## Problem

Conventional task managers optimise for capture. The list grows faster than the
work, and the list itself becomes a source of anxiety. The product this recreates
takes the opposite position: **a hard ceiling of five active tasks**, so adding
anything forces a decision about what deserves attention.

## Product statement

> Five slots. Complete what you start, or consciously let it go. Both outcomes are
> recorded honestly. No accounts. No cloud. No streaks-as-guilt.

## Users

- **The over-committed professional** who has 200 open todos and finishes few.
- **The intentional beginner** who wants a daily ritual, not a system to maintain.
- **The privacy-sensitive user** who wants their task history to stay on device.

## Jobs to be done

1. "Help me decide what to do today, not store everything I might do."
2. "Let me close the loop on something I started, with a small moment of reward."
3. "Let me release something without shame, and remember that I chose to."
4. "Show me the truth about how I work, not a gamified score."

## Scope (v1)

| Area | Included |
|---|---|
| Tasks | Create, complete by tap, complete by swipe, let go by swipe, undo |
| Capacity | Hard limit of five active tasks; the composer states the limit instead of silently disabling |
| History | All-time, this week, today, let-go counts; current streak; 18-week contribution grid; grouped recent outcomes; filter |
| Onboarding | Three steps with a visited-stack back behaviour |
| Settings | Appearance (system/light/dark), one accent, haptics, export, paste-import, about |
| Data | Local-first; SQLite on native, JSON snapshot on web; portable export document; destructive import requires inspect + confirm |
| Platforms | iOS, Android, web from one Expo codebase |
| Accessibility | Screen-reader labels and actions, 44pt targets, focus rings, AA contrast, dynamic type |

## Explicitly out of scope (and why)

- **Accounts and sync.** The product's premise is a private, local list. A sync
  layer would require conflict rules that change the five-slot semantics. The
  repository port and export schema are the seam for it; see ADR 0004.
- **Home-screen widgets.** The original ships them. A widget is a separate native
  target with its own lifecycle; it is a follow-up, not a screen.
- **Notifications and reminders.** Out of the philosophy: the app should not
  nag. A slot list is a decision surface, not an alarm.
- **Colour themes, icon packs, custom typography.** The design system is a
  primitive: one accent and two appearances. Anything more becomes a settings
  product of its own.
- **Server-side rendering.** The app is client-local. Expo web ships a single
  page; SEO is irrelevant for a personal tool.

## Success metrics

| Metric | Target | Why |
|---|---|---|
| Time to first task after cold start | < 1.5s on mid-range device | The product must feel like a sheet of paper |
| Swipe → outcome persisted | < 50ms perceived, < 250ms committed | Gesture must never feel like a form |
| Impossible UI states | 0 by construction | Every phase is a machine |
| Machine invariants covered by tests | 100% of catalog guarantees | The catalog is the contract |
| Data durability | No loss on process kill after commit | SQLite transaction per mutation |
| Accessibility | Every control reachable and labelled | Non-negotiable |

## User stories (acceptance)

1. **Add a task.** As a user with free slots, I tap "add a task", type, press
   enter, and the task appears at the end of my list. The composer closes and my
   draft is cleared.
2. **Add a sixth task.** As a user with five active tasks, tapping "add a task"
   tells me five is the limit and how to make room. It does not open a text field
   that will fail.
3. **Complete.** Tapping the circle completes the task: the row leaves, the
   completed count increments, a haptic fires, and an undo bar appears for six
   seconds.
4. **Let go.** Swiping left arms "let go"; past the threshold the row commits.
   Below the threshold it springs back without writing.
5. **Undo.** Pressing undo within the window restores the task into its original
   slot. After the window, undo is not offered; if the bus is full when restoring,
   the attempt fails with a message and the task stays released.
6. **History.** I open history and see all-time completions, this week, my
   current streak, what I have let go, an 18-week grid, and my recent outcomes
   grouped by day.
7. **Offline is the default.** Nothing in the app calls the network. Export is a
   local document; import is a local paste.
8. **Theme.** I choose dark appearance and the whole interface inverts, including
   the native status bar; my accent choice applies to interactive emphasis only.

## Open questions

- Should abandoning be counted as a "win" in the weekly stat? Current answer: it
  is recorded and displayed, but never counted as completion. The copy avoids
  judgement.
- Should the fifth slot be visually distinct? Current answer: no. The limit is
  communicated when it matters (capture), not pre-emptively.
