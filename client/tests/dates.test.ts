// Run: npm test   (Node strips the types itself, no test framework needed)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  addMonths,
  finishDate,
  monthKey,
  nextDue,
  period,
  when,
  ymd,
} from '../src/dates.ts'

const day = (s: string) => new Date(`${s}T00:00:00`) // local midnight, like the app uses

test('addMonths clamps to the end of a short month instead of overflowing', () => {
  assert.equal(ymd(addMonths(day('2027-01-31'), 1)), '2027-02-28')
  assert.equal(ymd(addMonths(day('2028-01-31'), 1)), '2028-02-29') // leap year
  assert.equal(ymd(addMonths(day('2026-11-30'), 3)), '2027-02-28') // crosses a year
})

test('nextDue never drifts: a 31st comes back after a short month', () => {
  assert.equal(ymd(nextDue('2026-01-31', 'month', day('2026-02-10'))), '2026-02-28')
  assert.equal(ymd(nextDue('2026-01-31', 'month', day('2026-03-01'))), '2026-03-31')
})

test('nextDue: today counts, past dates roll forward, future starts wait', () => {
  assert.equal(ymd(nextDue('2026-12-20', 'month', day('2026-12-20'))), '2026-12-20')
  assert.equal(ymd(nextDue('2026-12-20', 'month', day('2026-12-21'))), '2027-01-20')
  assert.equal(ymd(nextDue('2027-03-05', 'year', day('2026-12-20'))), '2027-03-05')
  assert.equal(ymd(nextDue('2026-12-01', 'week', day('2026-12-20'))), '2026-12-22') // 1, 8, 15, 22
  assert.equal(ymd(nextDue('2024-02-29', 'year', day('2026-12-20'))), '2027-02-28') // leap day
})

test('monthKey is the local month, used to tell if a cost is paid this month', () => {
  assert.equal(monthKey(day('2026-12-31')), '2026-12')
})

test('finishDate: months needed, or null when nothing is being saved', () => {
  assert.equal(ymd(finishDate(1800, 300, day('2026-12-20'))!), '2027-06-20')
  assert.equal(finishDate(1800, 0, day('2026-12-20')), null)
})

test('week starts on Monday and buckets line up with the ticks', () => {
  const sun = new Date(2026, 11, 20, 15, 0) // Sunday 20 Dec 2026
  const w = period('Week', sun)
  assert.equal(ymd(w.from), '2026-12-14')
  assert.equal(ymd(w.to), '2026-12-21')
  assert.equal(w.ticks[w.bucket(sun)], 'Sun')
  assert.equal(w.ticks[w.bucket(new Date(2026, 11, 14))], 'Mon')
})

test('month: week buckets cover the whole month, and the previous month starts right', () => {
  const m = period('Month', new Date(2026, 11, 20))
  assert.equal(ymd(m.prevFrom), '2026-11-01')
  assert.equal(m.ticks.length, 5) // 31 days
  assert.equal(m.ticks[m.bucket(new Date(2026, 11, 31))], 'Wk 5')
  assert.equal(period('Month', new Date(2027, 1, 10)).ticks.length, 4) // 28 days
})

test('day and year buckets', () => {
  const now = new Date(2026, 11, 20, 18, 30)
  const d = period('Day', now)
  assert.equal(d.ticks[d.bucket(now)], '6p')
  assert.equal(d.ticks[d.bucket(new Date(2026, 11, 20, 2, 59))], '12a')
  const y = period('Year', now)
  assert.equal(y.ticks[y.bucket(now)], 'D')
  assert.equal(ymd(y.prevFrom), '2025-01-01')
})

test('when: today, yesterday, weekday this week, then a date', () => {
  const now = new Date(2026, 11, 20, 12)
  assert.equal(when(new Date(2026, 11, 20, 8), now), 'Today')
  assert.equal(when(new Date(2026, 11, 19, 23), now), 'Yesterday')
  assert.equal(when(new Date(2026, 11, 18), now), new Date(2026, 11, 18).toLocaleDateString(undefined, { weekday: 'short' }))
  assert.equal(when(new Date(2026, 11, 1), now), new Date(2026, 11, 1).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }))
})
