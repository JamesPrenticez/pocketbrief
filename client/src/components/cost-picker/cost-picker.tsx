import { useState } from 'react'
import styled from 'styled-components'
import { type Cost, useList, useRemove, useSave } from '../../api'
import { ymd } from '../../dates'
import { Muted, TextInput, money } from '../../pages/shared'
import { AddDialog } from '../form/form'

type Preset = readonly [icon: string, name: string, category: string, monthly: number]

// Typical monthly amounts to start from; the user nudges them with − and +. Categories must be in CATEGORIES.
// Emoji are the icons: no icon library, and every OS already draws them in colour.
const PRESETS: Preset[] = [
  ['🏠', 'Rent', 'Housing', 1500],
  ['🏡', 'Mortgage', 'Housing', 1800],
  ['⚡', 'Power', 'Utilities', 90],
  ['💧', 'Water', 'Utilities', 40],
  ['🔥', 'Gas', 'Utilities', 60],
  ['🌐', 'Internet', 'Utilities', 70],
  ['📱', 'Phone', 'Bills', 50],
  ['🏛️', 'Property tax', 'Housing', 250],
  ['🚗', 'Car insurance', 'Insurance', 120],
  ['🩺', 'Health insurance', 'Insurance', 250],
  ['🛡️', 'Home insurance', 'Insurance', 80],
  ['🏦', 'Loan repayment', 'Bills', 300],
  ['🎓', 'Student loan', 'Bills', 250],
  ['🚌', 'Transit pass', 'Transport', 70],
  ['🅿️', 'Parking', 'Transport', 60],
  ['🎬', 'Video streaming', 'Subscriptions', 15],
  ['🎵', 'Music streaming', 'Subscriptions', 12],
  ['📺', 'TV package', 'Subscriptions', 25],
  ['☁️', 'Cloud storage', 'Subscriptions', 3],
  ['🎮', 'Gaming', 'Subscriptions', 15],
  ['🏋️', 'Gym', 'Health', 40],
  ['🧸', 'Childcare', 'Other', 400],
  ['🐾', 'Pet care', 'Other', 60],
  ['💇', 'Haircuts', 'Other', 40],
]

const PER_PAGE = 8 // the 9th cell of the 3x3 is always the "custom" tile

// Bigger amounts move in bigger steps, so Rent isn't 300 clicks away.
const stepOf = (n: number) => (n >= 500 ? 50 : n >= 100 ? 10 : n >= 20 ? 5 : 1)

// Bills mostly land around the 1st, and "today" would make every tile show as due this week.
const nextFirst = () => {
  const d = new Date()
  return ymd(new Date(d.getFullYear(), d.getMonth() + 1, 1))
}

const Box = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
`

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr)); /* minmax(0) so a wide tile can't push the grid off a phone screen */
  grid-template-rows: repeat(3, 1fr); /* every row as tall as the tallest, so pages don't jump */
  gap: var(--spacing-sm);
`

const Tile = styled.div<{ $on?: boolean }>`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--spacing-xs);
  padding: var(--spacing-sm) var(--spacing-xs);
  background: ${({ $on }) => ($on ? 'var(--color-primary-accent)' : 'var(--color-surface)')};
  border: 2px solid ${({ $on }) => ($on ? 'var(--color-primary)' : 'var(--color-border)')};
  border-radius: var(--border-radius-lg);
  text-align: center;
  font-size: var(--font-size-xs);
  line-height: 1.2;
`

// The icon + name is the tap target for adding; the − / + below it are separate buttons, so it can't be the whole tile.
const Pick = styled.button`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--spacing-xs);
  width: 100%;
  padding: 0;
  background: none;
  border: 0;
  color: inherit;
  font: inherit;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
`

const Icon = styled.span`
  font-size: 2.8rem;
  line-height: 1;
`

const Check = styled.span`
  position: absolute;
  top: var(--spacing-xs);
  right: var(--spacing-sm);
  color: var(--color-primary);
`

const Amount = styled.span`
  min-width: 0;
  font-size: var(--font-size-xxs);
`

const Stepper = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-xs);
  width: 100%;

  /* Three across on a phone leaves ~90px: not enough for "− $1,850 +", so the amount goes on its own line. */
  @media (max-width: 399px) {
    flex-wrap: wrap;
    justify-content: center;

    ${Amount} {
      order: -1;
      flex-basis: 100%;
      text-align: center;
    }
  }
`

const Nudge = styled.button`
  flex: none;
  width: 3rem;
  height: 3rem;
  padding: 0;
  background: var(--color-background);
  border: var(--border-thickness) solid var(--color-border);
  border-radius: 50%;
  color: var(--color-primary);
  font: inherit;
  font-size: var(--font-size-sm);
  line-height: 1;
  cursor: pointer;

  &:disabled {
    opacity: 0.35;
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
`

const Custom = styled(Tile).attrs({ as: 'button', type: 'button' })`
  grid-area: 3 / 3; /* bottom right on every page */
  justify-content: center;
  border-style: dashed;
  color: var(--color-primary);
  font-family: inherit;
  cursor: pointer;

  &:hover {
    background: var(--color-primary-accent);
  }

  &:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
`

const Pager = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--spacing-md);
`

const Chevron = styled(Nudge)`
  width: 4rem;
  height: 4rem;
`

// Tap a tile to add it as a monthly cost; tap it again to take it back. − / + set the estimate first.
// Which tiles are "added" comes from the saved costs (matched by name), so there's no selection state to lose.
export const CostPicker = () => {
  const costs = useList('costs')
  const save = useSave('costs')
  const remove = useRemove('costs')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [custom, setCustom] = useState(false)
  const [amounts, setAmounts] = useState<Record<string, number>>({}) // estimates changed from the default

  const saved = new Map((costs.data ?? []).map((c) => [c.name, c]))
  const busy = save.isPending || remove.isPending
  const q = query.trim().toLowerCase()
  const shown = PRESETS.filter(([, name, category]) => `${name} ${category}`.toLowerCase().includes(q))
  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE))
  const at = Math.min(page, pages - 1)

  const amountOf = ([, name, , monthly]: Preset) => saved.get(name)?.amount ?? amounts[name] ?? monthly

  const toggle = (p: Preset, row?: Cost) =>
    row
      ? remove.mutate(row.id)
      : save.mutate({ name: p[1], category: p[2], amount: amountOf(p), every: 'month', start: nextFirst(), paidMonth: null })

  const nudge = (p: Preset, dir: 1 | -1) =>
    setAmounts((a) => ({ ...a, [p[1]]: Math.max(stepOf(p[3]), amountOf(p) + dir * stepOf(p[3])) }))

  return (
    <Box>
      <Grid>
        {shown.slice(at * PER_PAGE, (at + 1) * PER_PAGE).map((p) => {
          const [icon, name, , monthly] = p
          const row = saved.get(name)
          const step = stepOf(monthly)
          return (
            <Tile key={name} $on={!!row}>
              <Pick type="button" aria-pressed={!!row} disabled={busy} onClick={() => toggle(p, row)}>
                <Icon aria-hidden>{icon}</Icon>
                {name}
              </Pick>
              {row && <Check aria-hidden>✓</Check>}
              <Stepper>
                <Nudge type="button" aria-label={`Less ${name}`} disabled={!!row || amountOf(p) <= step} onClick={() => nudge(p, -1)}>
                  −
                </Nudge>
                <Amount>{money(amountOf(p), amountOf(p) % 1 !== 0)}</Amount>
                <Nudge type="button" aria-label={`More ${name}`} disabled={!!row} onClick={() => nudge(p, 1)}>
                  +
                </Nudge>
              </Stepper>
            </Tile>
          )
        })}
        <Custom onClick={() => setCustom(true)}>
          <Icon aria-hidden>＋</Icon>
          Custom cost
        </Custom>
      </Grid>

      <Pager>
        <Chevron type="button" aria-label="Previous page" disabled={at === 0} onClick={() => setPage(at - 1)}>
          ‹
        </Chevron>
        <Muted>
          {shown.length ? `${at + 1} / ${pages}` : 'No match. Try the Custom cost tile.'}
        </Muted>
        <Chevron type="button" aria-label="Next page" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>
          ›
        </Chevron>
      </Pager>

      <TextInput
        type="search"
        aria-label="Search costs"
        placeholder="Search, e.g. gym (Enter adds)"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setPage(0)
        }}
        onKeyDown={(e) => {
          const p = shown[0]
          if (e.key !== 'Enter' || !p || busy) return
          e.preventDefault()
          if (!saved.has(p[1])) toggle(p)
          setQuery('')
        }}
      />

      {custom && <AddDialog kind="cost" onClose={() => setCustom(false)} />}
    </Box>
  )
}
