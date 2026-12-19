import { useState } from 'react'
import styled from 'styled-components'
import {
  Button,
  Card,
  CardTitle,
  List,
  Muted,
  Page,
  PageHeader,
  Pill,
  Progress,
  SERIES,
  Stat,
  StatGrid,
  money,
} from './shared'

type Bucket = readonly [label: string, spent: number]
interface PeriodData {
  label: string // "Today", "This week"...
  by: string // what the chart buckets are
  prevLabel: string
  total: number
  prev: number
  budget: number
  buckets: Bucket[]
}

// Mock data: replace with the real API. The four periods are the product's core views.
const PERIODS: Record<'Day' | 'Week' | 'Month' | 'Year', PeriodData> = {
  Day: {
    label: 'Today',
    by: 'by time of day',
    prevLabel: 'yesterday',
    total: 64.2,
    prev: 81.5,
    budget: 80,
    buckets: [
      ['6a', 0],
      ['9a', 4.5],
      ['12p', 18.2],
      ['3p', 3.5],
      ['6p', 32],
      ['9p', 6],
    ],
  },
  Week: {
    label: 'This week',
    by: 'by day',
    prevLabel: 'last week',
    total: 412.6,
    prev: 389.1,
    budget: 500,
    buckets: [
      ['Mon', 48.3],
      ['Tue', 22.1],
      ['Wed', 71.4],
      ['Thu', 38.9],
      ['Fri', 96.2],
      ['Sat', 104.5],
      ['Sun', 31.2],
    ],
  },
  Month: {
    label: 'This month',
    by: 'by week',
    prevLabel: 'last month',
    total: 1840,
    prev: 1962,
    budget: 2200,
    buckets: [
      ['Wk 1', 412],
      ['Wk 2', 388],
      ['Wk 3', 465],
      ['Wk 4', 347],
      ['Wk 5', 228],
    ],
  },
  Year: {
    label: 'This year',
    by: 'by month',
    prevLabel: 'last year',
    total: 21460,
    prev: 20110,
    budget: 26000,
    buckets: [
      ['J', 1620],
      ['F', 1740],
      ['M', 1810],
      ['A', 1690],
      ['M', 1925],
      ['J', 1780],
      ['J', 1850],
      ['A', 1960],
      ['S', 1730],
      ['O', 1880],
      ['N', 1790],
      ['D', 1685],
    ],
  },
}
type PeriodName = keyof typeof PERIODS

// Shares of the period total, so every period reuses one list.
const CATEGORIES: [name: string, share: number][] = [
  ['Groceries', 0.31],
  ['Bills', 0.2],
  ['Eating out', 0.19],
  ['Transport', 0.16],
  ['Fun', 0.14],
]

const RECENT: [name: string, category: string, when: string, amount: number][] =
  [
    ['Fresh Market', 'Groceries', 'Today', 48.2],
    ['City Transit', 'Transport', 'Today', 16],
    ['Corner Cafe', 'Eating out', 'Yesterday', 9.5],
    ['Power Co', 'Bills', 'Yesterday', 142],
    ['Cinema', 'Fun', 'Sat', 27],
    ['Bakery', 'Eating out', 'Fri', 12.4],
  ]

const Segmented = styled.div`
  display: inline-flex;
  padding: var(--spacing-xs);
  background: var(--color-surface);
  border: var(--border-thickness) solid var(--color-border);
  border-radius: var(--border-radius-md);
`

const Segment = styled.button`
  min-width: 8rem;
  height: calc(var(--height-control) - var(--spacing-sm));
  padding: 0 var(--spacing-md);
  background: none;
  border-radius: var(--border-radius-sm);
  color: var(--color-text);
  font-size: var(--font-size-xs);
  cursor: pointer;

  /* Four equal thumb-sized segments that always fit the screen */
  @media (max-width: 767px) {
    flex: 1;
    min-width: 0;
    padding: 0;
    height: var(--height-control);
  }

  &:hover {
    background: var(--color-primary-accent);
  }

  &[aria-pressed='true'] {
    background: var(--color-primary);
    color: var(--color-on-primary);
  }

  &:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
`

const Split = styled.div`
  display: grid;
  gap: var(--spacing-md);

  @media (min-width: 900px) {
    grid-template-columns: 2fr 1fr;
  }
`

const Chart = styled.div`
  display: flex;
  align-items: flex-end;
  gap: var(--spacing-sm);
  padding-top: var(--spacing-sm);
`

const Col = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: var(--spacing-xs);
  text-align: center;
`

// Hidden until hovered, except on the peak bar. The slot is always reserved so the card never jumps.
const Value = styled.span`
  display: flex;
  justify-content: center;
  visibility: hidden;
  font-size: var(--font-size-xxs);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;

  ${Col}:hover &,
  ${Col}[data-peak] & {
    visibility: visible;
  }
`

const Bar = styled.div`
  border-radius: var(--border-radius-sm) var(--border-radius-sm) 0 0;
  background: var(--color-chart-spending);
  transition: background 0.15s linear;

  ${Col}[data-peak] & {
    background: var(--color-primary);
  }
`

const Tick = styled.span`
  color: var(--color-text-muted);
  font-size: var(--font-size-xxs);
`

const Row = styled.div`
  display: flex;
  align-items: baseline;
  gap: var(--spacing-sm);
  margin-bottom: var(--spacing-xs);

  > :first-child {
    flex: 1;
  }
`

const Dot = styled.span`
  display: inline-block;
  width: 1rem;
  height: 1rem;
  margin-right: var(--spacing-sm);
  border-radius: 50%;
`

const Expense = styled.li`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
  padding-bottom: var(--spacing-md);
  border-bottom: var(--border-thickness) solid var(--color-border);

  &:last-child {
    padding-bottom: 0;
    border-bottom: 0;
  }
`

export const Hub = () => {
  const [name, setName] = useState<PeriodName>('Month')
  const p = PERIODS[name]

  const cents = p.total < 1000
  const left = p.budget - p.total
  const delta = p.total - p.prev
  const max = Math.max(...p.buckets.map(([, v]) => v))
  const peak = p.buckets.findIndex(([, v]) => v === max)
  const topShare = CATEGORIES[0][1]

  return (
    <Page>
      <PageHeader title="Hub" subtitle="Where your money went, at a glance.">
        <Button type="button">New expense</Button>
      </PageHeader>

      <Segmented role="group" aria-label="Time period">
        {(Object.keys(PERIODS) as PeriodName[]).map((n) => (
          <Segment
            key={n}
            type="button"
            aria-pressed={n === name}
            onClick={() => setName(n)}
          >
            {n}
          </Segment>
        ))}
      </Segmented>

      <StatGrid>
        <Stat
          label={`Spent ${p.label.toLowerCase()}`}
          value={money(p.total, cents)}
        >
          <Pill $tone={delta > 0 ? 'negative' : 'positive'}>
            {delta > 0 ? '+' : '−'}
            {money(Math.abs(delta), cents)} vs {p.prevLabel}
          </Pill>
        </Stat>

        <Stat
          label={left >= 0 ? 'Left in budget' : 'Over budget'}
          value={money(Math.abs(left), cents)}
        >
          <Progress
            value={p.total}
            max={p.budget}
            color={
              left >= 0 ? 'var(--color-secondary)' : 'var(--color-negative)'
            }
            label="Budget used"
          />
          <Muted>of {money(p.budget)}</Muted>
        </Stat>

        <Stat label="Biggest category" value={CATEGORIES[0][0]}>
          <Muted>{money(p.total * topShare, cents)} so far</Muted>
        </Stat>
      </StatGrid>

      <Split>
        <Card>
          <CardTitle>Spending {p.by}</CardTitle>
          <Chart
            role="img"
            aria-label={`Spending ${p.by}, peaking at ${p.buckets[peak][0]} with ${money(max, cents)}`}
          >
            {p.buckets.map(([label, v], i) => (
              <Col
                key={i}
                title={`${label}: ${money(v, true)}`}
                data-peak={i === peak || undefined}
              >
                <Value>{money(v)}</Value>
                <Bar
                  style={{ height: `${Math.max(0.4, (v / max) * 16)}rem` }}
                />
                <Tick>{label}</Tick>
              </Col>
            ))}
          </Chart>
        </Card>

        <Card>
          <CardTitle>Where it went</CardTitle>
          <List>
            {CATEGORIES.map(([cat, share], i) => (
              <li key={cat}>
                <Row>
                  <span>{cat}</span>
                  <Muted>{Math.round(share * 100)}%</Muted>
                  <strong>{money(p.total * share, cents)}</strong>
                </Row>
                <Progress
                  value={share}
                  max={topShare}
                  color={SERIES[i]}
                  label={`${cat} share of spending`}
                />
              </li>
            ))}
          </List>
        </Card>
      </Split>

      <Card>
        <CardTitle>Recent expenses</CardTitle>
        <List>
          {RECENT.map(([merchant, cat, when, amount]) => (
            <Expense key={merchant}>
              <div>
                <div>{merchant}</div>
                <Muted>
                  <Dot
                    style={{
                      background:
                        SERIES[CATEGORIES.findIndex(([c]) => c === cat)],
                    }}
                  />
                  {cat} · {when}
                </Muted>
              </div>
              <strong>{money(amount, true)}</strong>
            </Expense>
          ))}
        </List>
      </Card>
    </Page>
  )
}
