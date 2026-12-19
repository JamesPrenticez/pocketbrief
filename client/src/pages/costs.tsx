import { useState } from 'react'
import styled from 'styled-components'
import { type Cost, useList, useSave } from '../api'
import { AddDialog } from '../components/form/form'
import { type Every, monthKey, nextDue, startOfDay } from '../dates'
import {
  Button,
  Card,
  CardTitle,
  Empty,
  Muted,
  Page,
  PageHeader,
  Pending,
  Progress,
  Remove,
  Stat,
  StatGrid,
  TONES,
  type Tone,
  money,
} from './shared'

const PER_MONTH: Record<Every, number> = {
  week: 52 / 12,
  month: 1,
  year: 1 / 12,
}
const SUFFIX: Record<Every, string> = { week: '/wk', month: '/mo', year: '/yr' }

const monthly = (c: Cost) => c.amount * PER_MONTH[c.every]
const next = (c: Cost) => nextDue(c.start, c.every)
const dueIn = (c: Cost) => Math.round((+next(c) - +startOfDay(new Date())) / 864e5)
const dueDate = (c: Cost) =>
  next(c).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

// ponytail: "paid" is per calendar month, not per bill: weekly costs and yearly ones share it.
// Real per-occurrence payments would need a Payment table.
const isPaid = (c: Cost) => c.paidMonth === monthKey(new Date())

// "Due" matches the Due-in-7-days stat card; anything later is "Soon".
const status = (c: Cost) =>
  isPaid(c) ? 'paid' : dueIn(c) <= 7 ? 'due' : 'soon'
const STATUS: Record<
  ReturnType<typeof status>,
  { label: string; tone: Tone }
> = {
  due: { label: 'Due', tone: 'negative' },
  soon: { label: 'Soon', tone: 'warning' },
  paid: { label: 'Paid', tone: 'positive' },
}

// Status chip that doubles as the paid toggle; colours come from the Pill tones.
const RowButton = styled(Button)<{ $tone: Tone }>`
  min-width: 6rem;
  height: auto;
  padding: var(--spacing-xs) var(--spacing-sm);
  border: var(--border-thickness) solid currentColor;
  background: ${({ $tone }) => TONES[$tone][0]};
  color: ${({ $tone }) => TONES[$tone][1]};

  &:hover {
    background: ${({ $tone }) => TONES[$tone][0]};
    filter: brightness(0.95);
  }
`

const TableWrap = styled.div`
  overflow-x: auto;
`

const Table = styled.table`
  width: 100%;
  min-width: 56rem;
  border-collapse: collapse;
  text-align: left;

  th {
    padding-bottom: var(--spacing-sm);
    color: var(--color-text-muted);
    font-size: var(--font-size-xxs);
    font-weight: var(--font-weight-semibold);
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  td {
    padding: var(--spacing-md) 0;
    border-top: var(--border-thickness) solid var(--color-border);
  }

  .num {
    text-align: right;
  }

  /* Mobile: each row becomes two lines, "name … amount" over "category … due".
     The per-month column is dropped; the stat cards above already total it. */
  @media (max-width: 767px) {
    min-width: 0;

    &,
    tbody {
      display: block;
    }

    thead,
    td:nth-child(5) {
      display: none;
    }

    tr {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: var(--spacing-xs) var(--spacing-md);
      padding: var(--spacing-md) 0;
      border-top: var(--border-thickness) solid var(--color-border);
    }

    td {
      padding: 0;
      border: 0;
    }

    td:nth-child(1) {
      grid-area: 1 / 1;
    }
    td:nth-child(2) {
      grid-area: 2 / 1;
    }
    td:nth-child(3) {
      grid-area: 2 / 2;
      text-align: right;
    }
    td:nth-child(4) {
      grid-area: 1 / 2;
    }
    td:nth-child(6) {
      grid-area: 3 / 1 / auto / -1;
    }
  }
`

export const Costs = () => {
  const [adding, setAdding] = useState(false)
  const costs = useList('costs')
  const save = useSave('costs')
  if (!costs.data) return <Pending q={[costs]} />

  const all = costs.data
  const toggle = (c: Cost) =>
    save.mutate({ ...c, paidMonth: isPaid(c) ? null : monthKey(new Date()) })

  const perMonth = all.reduce((sum, c) => sum + monthly(c), 0)
  const paid = all.reduce((sum, c) => sum + (isPaid(c) ? monthly(c) : 0), 0)
  const soon = all.filter((c) => status(c) === 'due')
  const soonTotal = soon.reduce((sum, c) => sum + c.amount, 0)

  return (
    <Page>
      <PageHeader
        title="Costs"
        subtitle="Bills and subscriptions that come around on repeat."
      >
        <Button type="button" onClick={() => setAdding(true)}>
          Add cost
        </Button>
      </PageHeader>

      <StatGrid>
        <Stat label="Per month" value={money(perMonth)}>
          <Muted>
            {all.length} recurring {all.length === 1 ? 'cost' : 'costs'}
          </Muted>
        </Stat>
        <Stat label="Per year" value={money(perMonth * 12)} />
        <Stat label="Due in 7 days" value={money(soonTotal, true)}>
          <Muted>{soon.map((c) => c.name).join(', ')}</Muted>
        </Stat>
      </StatGrid>

      {all.length === 0 ? (
        <Empty>
          No recurring costs yet. Add your rent, power, subscriptions — anything
          that repeats — and we'll track what's due next.
        </Empty>
      ) : (
        <>
          <Card>
            <CardTitle>Paid this month</CardTitle>
            <Progress
              value={paid}
              max={perMonth}
              color="var(--color-positive)"
              label="Monthly costs paid"
            />
            <Muted>
              {money(paid)} of {money(perMonth)} paid ·{' '}
              {money(perMonth - paid)} outstanding
            </Muted>
          </Card>

          <Card>
            <CardTitle>Upcoming</CardTitle>
            <TableWrap>
              <Table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Category</th>
                    <th>Next due</th>
                    <th className="num">Amount</th>
                    <th className="num">Per month</th>
                    <th className="num">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {[...all]
                    .sort((a, b) => dueIn(a) - dueIn(b))
                    .map((c) => (
                      <tr key={c.id}>
                        <td>
                          {c.name}{' '}
                          <Remove path="costs" id={c.id} label={c.name} />
                        </td>
                        <td>
                          <Muted>{c.category}</Muted>
                        </td>
                        <td>{dueDate(c)}</td>
                        <td className="num">
                          {money(c.amount, true)}{' '}
                          <Muted>{SUFFIX[c.every]}</Muted>
                        </td>
                        <td className="num">{money(monthly(c), true)}</td>
                        <td className="num">
                          <RowButton
                            type="button"
                            $tone={STATUS[status(c)].tone}
                            title={isPaid(c) ? 'Mark as unpaid' : 'Mark as paid'}
                            onClick={() => toggle(c)}
                          >
                            {STATUS[status(c)].label}
                          </RowButton>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </Table>
            </TableWrap>
          </Card>
        </>
      )}

      {adding && <AddDialog kind="cost" onClose={() => setAdding(false)} />}
    </Page>
  )
}
