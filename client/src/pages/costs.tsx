import styled from 'styled-components'
import {
  Button,
  Card,
  CardTitle,
  Muted,
  Page,
  PageHeader,
  Pill,
  SERIES,
  Stat,
  StatGrid,
  money,
} from './shared'

type Every = 'week' | 'month' | 'year'

// Mock data: replace with the real API. dueIn = days from today.
const COSTS: {
  name: string
  category: string
  amount: number
  every: Every
  dueIn: number
}[] = [
  { name: 'Rent', category: 'Housing', amount: 1850, every: 'month', dueIn: 3 },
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
  { name: 'Gym', category: 'Health', amount: 18.5, every: 'week', dueIn: 2 },
  {
    name: 'Spotify',
    category: 'Subscriptions',
    amount: 12.99,
    every: 'month',
    dueIn: 6,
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

// Biggest share first, so the stacked bar and legend read in the same order.
const BY_CATEGORY = Object.entries(
  COSTS.reduce<Record<string, number>>(
    (acc, c) => ({ ...acc, [c.category]: (acc[c.category] ?? 0) + monthly(c) }),
    {},
  ),
).sort((a, b) => b[1] - a[1])

const Stack = styled.div`
  display: flex;
  gap: 0.2rem;
  height: 2.4rem;
  border-radius: var(--border-radius-sm);
  overflow: hidden;
`

const Legend = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr));
  gap: var(--spacing-md);
  list-style: none;
`

const LegendItem = styled.li`
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);

  > :last-child {
    margin-left: auto;
  }
`

const Dot = styled.span`
  flex-shrink: 0;
  width: 1rem;
  height: 1rem;
  border-radius: 50%;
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
  }
`

export const Costs = () => {
  const perMonth = COSTS.reduce((sum, c) => sum + monthly(c), 0)
  const soon = COSTS.filter((c) => c.dueIn <= 7)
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
          <Muted>{COSTS.length} recurring costs</Muted>
        </Stat>
        <Stat label="Per year" value={money(perMonth * 12)} />
        <Stat label="Due in 7 days" value={money(soonTotal, true)}>
          <Muted>{soon.map((c) => c.name).join(', ')}</Muted>
        </Stat>
      </StatGrid>

      <Card>
        <CardTitle>Where your fixed costs go</CardTitle>
        <Stack role="img" aria-label="Share of monthly costs by category">
          {BY_CATEGORY.map(([cat, amount], i) => (
            <div
              key={cat}
              title={cat}
              style={{ flex: amount, background: SERIES[i] }}
            />
          ))}
        </Stack>
        <Legend>
          {BY_CATEGORY.map(([cat, amount], i) => (
            <LegendItem key={cat}>
              <Dot style={{ background: SERIES[i] }} />
              <span>{cat}</span>
              <Muted>
                {Math.round((amount / perMonth) * 100)}% · {money(amount)}/mo
              </Muted>
            </LegendItem>
          ))}
        </Legend>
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
              </tr>
            </thead>
            <tbody>
              {[...COSTS]
                .sort((a, b) => a.dueIn - b.dueIn)
                .map((c) => (
                  <tr key={c.name}>
                    <td>{c.name}</td>
                    <td>
                      <Muted>{c.category}</Muted>
                    </td>
                    <td>
                      {dueDate(c.dueIn)}{' '}
                      {c.dueIn <= 7 && <Pill $tone="warning">Soon</Pill>}
                    </td>
                    <td className="num">
                      {money(c.amount, true)} <Muted>{SUFFIX[c.every]}</Muted>
                    </td>
                    <td className="num">{money(monthly(c), true)}</td>
                  </tr>
                ))}
            </tbody>
          </Table>
        </TableWrap>
      </Card>
    </Page>
  )
}
