import { useState } from 'react'
import styled from 'styled-components'
import { type Expense as ExpenseRow, useList } from '../api'
import { AddDialog, type Kind } from '../components/form/form'
import { PERIOD_NAMES, type PeriodName, period, when } from '../dates'
import {
  Button,
  Card,
  CardTitle,
  Empty,
  List,
  Muted,
  Page,
  PageHeader,
  Pending,
  Pill,
  Progress,
  Remove,
  Stat,
  StatGrid,
  categoryColour,
  money,
} from './shared'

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

const Side = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--spacing-xs);
`

const sum = (rows: ExpenseRow[]) => rows.reduce((total, e) => total + e.amount, 0)

export const Hub = () => {
  const [name, setName] = useState<PeriodName>('Month')
  const [adding, setAdding] = useState<Kind | null>(null)
  const expenses = useList('expenses')
  const budgets = useList('budgets')
  if (!expenses.data || !budgets.data) return <Pending q={[expenses, budgets]} />

  const all = expenses.data
  const p = period(name)
  const within = (from: Date, to: Date) =>
    all.filter((e) => {
      const t = new Date(e.at)
      return t >= from && t < to
    })
  const mine = within(p.from, p.to)
  const total = sum(mine)
  const delta = total - sum(within(p.prevFrom, p.from))
  const budget = budgets.data.reduce((t, b) => t + b.limit, 0) * p.perMonth
  const left = budget - total
  const cents = total < 1000

  const buckets = p.ticks.map(
    (tick, i) =>
      [tick, sum(mine.filter((e) => p.bucket(new Date(e.at)) === i))] as const,
  )
  const max = Math.max(...buckets.map(([, v]) => v))
  const peak = max > 0 ? buckets.findIndex(([, v]) => v === max) : -1

  const byCategory = new Map<string, number>()
  for (const e of mine)
    byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount)
  const categories = [...byCategory].sort((a, b) => b[1] - a[1]).slice(0, 5)
  const biggest = categories[0]

  const recent = [...all]
    .sort((a, b) => +new Date(b.at) - +new Date(a.at))
    .slice(0, 6)

  return (
    <Page>
      <PageHeader title="Hub" subtitle="Where your money went, at a glance.">
        <Button type="button" onClick={() => setAdding('expense')}>
          New expense
        </Button>
      </PageHeader>

      {all.length === 0 ? (
        <Empty>
          Nothing logged yet. Add your first expense and this page fills in:
          spending by day, week, month and year, and where it went.
        </Empty>
      ) : (
        <>
          <Segmented role="group" aria-label="Time period">
            {PERIOD_NAMES.map((n) => (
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
              value={money(total, cents)}
            >
              <Pill $tone={delta > 0 ? 'negative' : 'positive'}>
                {delta > 0 ? '+' : '−'}
                {money(Math.abs(delta), cents)} vs {p.prevLabel}
              </Pill>
            </Stat>

            {budget > 0 ? (
              <Stat
                label={left >= 0 ? 'Left in budget' : 'Over budget'}
                value={money(Math.abs(left), cents)}
              >
                <Progress
                  value={total}
                  max={budget}
                  color={
                    left >= 0 ? 'var(--color-secondary)' : 'var(--color-negative)'
                  }
                  label="Budget used"
                />
                <Muted>of {money(budget)}</Muted>
              </Stat>
            ) : (
              <Stat label="Budget" value="Not set">
                <Button
                  type="button"
                  style={{ alignSelf: 'flex-start' }}
                  onClick={() => setAdding('budget')}
                >
                  Set a budget
                </Button>
              </Stat>
            )}

            <Stat label="Biggest category" value={biggest?.[0] ?? '—'}>
              {biggest && <Muted>{money(biggest[1], cents)} so far</Muted>}
            </Stat>
          </StatGrid>

          <Split>
            <Card>
              <CardTitle>Spending {p.by}</CardTitle>
              <Chart
                role="img"
                aria-label={`Spending ${p.by}${peak >= 0 ? `, peaking at ${buckets[peak][0]} with ${money(max, cents)}` : ', nothing yet'}`}
              >
                {buckets.map(([label, v], i) => (
                  <Col
                    key={i}
                    title={`${label}: ${money(v, true)}`}
                    data-peak={i === peak || undefined}
                  >
                    <Value>{money(v)}</Value>
                    <Bar
                      style={{
                        height: `${Math.max(0.4, max > 0 ? (v / max) * 16 : 0)}rem`,
                      }}
                    />
                    <Tick>{label}</Tick>
                  </Col>
                ))}
              </Chart>
            </Card>

            <Card>
              <CardTitle>Where it went</CardTitle>
              {categories.length === 0 ? (
                <Muted>Nothing spent {p.label.toLowerCase()}.</Muted>
              ) : (
                <List>
                  {categories.map(([cat, amount]) => (
                    <li key={cat}>
                      <Row>
                        <span>{cat}</span>
                        <Muted>{Math.round((amount / total) * 100)}%</Muted>
                        <strong>{money(amount, cents)}</strong>
                      </Row>
                      <Progress
                        value={amount}
                        max={biggest[1]}
                        color={categoryColour(cat)}
                        label={`${cat} share of spending`}
                      />
                    </li>
                  ))}
                </List>
              )}
            </Card>
          </Split>

          <Card>
            <CardTitle>Recent expenses</CardTitle>
            <List>
              {recent.map((e) => (
                <Expense key={e.id}>
                  <div>
                    <div>{e.name}</div>
                    <Muted>
                      <Dot style={{ background: categoryColour(e.category) }} />
                      {e.category} · {when(new Date(e.at))}
                    </Muted>
                  </div>
                  <Side>
                    <strong>{money(e.amount, true)}</strong>
                    <Remove path="expenses" id={e.id} label={e.name} />
                  </Side>
                </Expense>
              ))}
            </List>
          </Card>
        </>
      )}

      {adding && <AddDialog kind={adding} onClose={() => setAdding(null)} />}
    </Page>
  )
}
