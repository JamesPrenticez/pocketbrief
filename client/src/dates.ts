// Date maths for the pages. No React in here so tests/dates.test.ts can run it straight under `node --test`.

export type Every = 'week' | 'month' | 'year'

const pad = (n: number) => String(n).padStart(2, '0')

export const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate())

// Local "yyyy-mm-dd", the format <input type="date"> and the API both use. (toISOString would give the UTC day.)
export const ymd = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// Local "yyyy-mm-ddThh:mm", the format <input type="datetime-local"> uses.
export const localInput = (d: Date) => `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`

export const parseYmd = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// "2026-12": which month a cost was last paid in.
export const monthKey = (d: Date) => ymd(d).slice(0, 7)

// Adds months but clamps the day instead of overflowing like Date does (31 Jan + 1 month = 28 Feb, not 3 Mar).
export const addMonths = (d: Date, n: number) => {
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate()
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last))
}

// First due date on or after `today` for a cost that repeats from `start`.
// Always counted from `start` (not step by step), so a 31st never drifts down to the 28th for good.
export const nextDue = (start: string, every: Every, today = startOfDay(new Date())) => {
  const first = parseYmd(start)
  const at = (k: number) =>
    every === 'week'
      ? new Date(first.getFullYear(), first.getMonth(), first.getDate() + 7 * k)
      : addMonths(first, k * (every === 'month' ? 1 : 12))
  let k = 0
  while (at(k) < today) k++
  return at(k)
}

// Date a goal is reached if the monthly amount is saved from `today`; null if nothing is being saved.
export const finishDate = (left: number, monthly: number, today = startOfDay(new Date())) =>
  monthly > 0 ? addMonths(today, Math.ceil(left / monthly)) : null

// "Today", "Yesterday", "Sat", "3 Dec"
export const when = (t: Date, now = new Date()) => {
  const days = Math.round((+startOfDay(now) - +startOfDay(t)) / 864e5)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return days > 1 && days < 7
    ? t.toLocaleDateString(undefined, { weekday: 'short' })
    : t.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

export const PERIOD_NAMES = ['Day', 'Week', 'Month', 'Year'] as const
export type PeriodName = (typeof PERIOD_NAMES)[number]

// The current range is [from, to); the one before it is [prevFrom, from).
export interface Period {
  label: string // "Today", "This week"...
  by: string // what the chart buckets are
  prevLabel: string
  from: Date
  to: Date
  prevFrom: Date
  ticks: string[] // one label per chart bar
  bucket: (t: Date) => number // which bar a moment falls into
  perMonth: number // monthly budget x this = the budget for the period
}

export const period = (name: PeriodName, now = new Date()): Period => {
  const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()]
  switch (name) {
    case 'Day':
      return {
        label: 'Today',
        by: 'by time of day',
        prevLabel: 'yesterday',
        from: new Date(y, m, d),
        to: new Date(y, m, d + 1),
        prevFrom: new Date(y, m, d - 1),
        ticks: ['12a', '3a', '6a', '9a', '12p', '3p', '6p', '9p'],
        bucket: (t) => Math.floor(t.getHours() / 3),
        perMonth: 12 / 365,
      }
    case 'Week': {
      const monday = d - ((now.getDay() + 6) % 7)
      return {
        label: 'This week',
        by: 'by day',
        prevLabel: 'last week',
        from: new Date(y, m, monday),
        to: new Date(y, m, monday + 7),
        prevFrom: new Date(y, m, monday - 7),
        ticks: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        bucket: (t) => (t.getDay() + 6) % 7,
        perMonth: 12 / 52,
      }
    }
    case 'Month': {
      const weeks = Math.ceil(new Date(y, m + 1, 0).getDate() / 7)
      return {
        label: 'This month',
        by: 'by week',
        prevLabel: 'last month',
        from: new Date(y, m, 1),
        to: new Date(y, m + 1, 1),
        prevFrom: new Date(y, m - 1, 1),
        ticks: Array.from({ length: weeks }, (_, i) => `Wk ${i + 1}`),
        bucket: (t) => Math.floor((t.getDate() - 1) / 7),
        perMonth: 1,
      }
    }
    case 'Year':
      return {
        label: 'This year',
        by: 'by month',
        prevLabel: 'last year',
        from: new Date(y, 0, 1),
        to: new Date(y + 1, 0, 1),
        prevFrom: new Date(y - 1, 0, 1),
        ticks: [...'JFMAMJJASOND'],
        bucket: (t) => t.getMonth(),
        perMonth: 12,
      }
  }
}
