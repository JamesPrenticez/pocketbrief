import { useState } from 'react'
import styled from 'styled-components'
import {
  Button,
  Card,
  CardTitle,
  Muted,
  Page,
  PageHeader,
  Progress,
  Stat,
  StatGrid,
  TONES,
  type Tone,
  money,
} from './shared'

type Every = 'week' | 'month' | 'year'

// Mock data: replace with the real API. dueIn = days from today; paid = settled this month.
const COSTS: {
  name: string
  category: string
  amount: number
  every: Every
  dueIn: number
  paid?: boolean
}[] = [
  {
    name: 'Rent',
    category: 'Housing',
    amount: 1850,
    every: 'month',
    dueIn: 3,
    paid: true,
  },
  {
    name: 'Power',
    category: 'Utilities',
    amount: 142,
    every: 'month',
    dueIn: 9,
  },
  {
    name: 'Internet',
    category: 'Utilities',
    amount: 89,
    every: 'month',
    dueIn: 14,
  },
  {
    name: 'Phone plan',
    category: 'Utilities',
    amount: 65,
    every: 'month',
    dueIn: 21,
  },
  {
    name: 'Car insurance',
    category: 'Insurance',
    amount: 1260,
    every: 'year',
    dueIn: 47,
  },
  {
    name: 'Contents insurance',
    category: 'Insurance',
    amount: 420,
    every: 'year',
    dueIn: 112,
  },
  {
    name: 'Gym',
    category: 'Health',
    amount: 18.5,
    every: 'week',
    dueIn: 2,
    paid: true,
  },
  {
    name: 'Spotify',
    category: 'Subscriptions',
    amount: 12.99,
    every: 'month',
    dueIn: 6,
    paid: true,
  },
  {
    name: 'Netflix',
    category: 'Subscriptions',
    amount: 22.99,
    every: 'month',
    dueIn: 11,
  },
  {
    name: 'Cloud storage',
    category: 'Subscriptions',
    amount: 4.99,
    every: 'month',
    dueIn: 18,
  },
  {
    name: 'Domain name',
    category: 'Subscriptions',
    amount: 24,
    every: 'year',
    dueIn: 83,
  },
]

const PER_MONTH: Record<Every, number> = {
  week: 52 / 12,
  month: 1,
  year: 1 / 12,
}
const SUFFIX: Record<Every, string> = { week: '/wk', month: '/mo', year: '/yr' }

const monthly = (c: (typeof COSTS)[number]) => c.amount * PER_MONTH[c.every]
const dueDate = (days: number) =>
  new Date(Date.now() + days * 864e5).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  })

// "Due" matches the Due-in-7-days stat card; anything later is "Soon".
const status = (c: (typeof COSTS)[number]) =>
  c.paid ? 'paid' : c.dueIn <= 7 ? 'due' : 'soon'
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
  const [costs, setCosts] = useState(COSTS)
  const toggle = (name: string) =>
    setCosts((cs) =>
      cs.map((c) => (c.name === name ? { ...c, paid: !c.paid } : c)),
    )

  const perMonth = costs.reduce((sum, c) => sum + monthly(c), 0)
  const paid = costs.reduce((sum, c) => sum + (c.paid ? monthly(c) : 0), 0)
  const soon = costs.filter((c) => status(c) === 'due')
  const soonTotal = soon.reduce((sum, c) => sum + c.amount, 0)

  return (
    <Page>
      <PageHeader
        title="Costs"
        subtitle="Bills and subscriptions that come around on repeat."
      >
        <Button type="button">Add cost</Button>
      </PageHeader>

      <StatGrid>
        <Stat label="Per month" value={money(perMonth)}>
          <Muted>{costs.length} recurring costs</Muted>
        </Stat>
        <Stat label="Per year" value={money(perMonth * 12)} />
        <Stat label="Due in 7 days" value={money(soonTotal, true)}>
          <Muted>{soon.map((c) => c.name).join(', ')}</Muted>
        </Stat>
      </StatGrid>

      <Card>
        <CardTitle>Paid this month</CardTitle>
        <Progress
          value={paid}
          max={perMonth}
          color="var(--color-positive)"
          label="Monthly costs paid"
        />
        <Muted>
          {money(paid)} of {money(perMonth)} paid · {money(perMonth - paid)}{' '}
          outstanding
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
              {[...costs]
                .sort((a, b) => a.dueIn - b.dueIn)
                .map((c) => (
                  <tr key={c.name}>
                    <td>{c.name}</td>
                    <td>
                      <Muted>{c.category}</Muted>
                    </td>
                    <td>{dueDate(c.dueIn)}</td>
                    <td className="num">
                      {money(c.amount, true)} <Muted>{SUFFIX[c.every]}</Muted>
                    </td>
                    <td className="num">{money(monthly(c), true)}</td>
                    <td className="num">
                      <RowButton
                        type="button"
                        $tone={STATUS[status(c)].tone}
                        title={c.paid ? 'Mark as unpaid' : 'Mark as paid'}
                        onClick={() => toggle(c.name)}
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
    </Page>
  )
}
