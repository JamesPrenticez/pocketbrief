import { useState } from 'react'
import styled from 'styled-components'
import { type Goal, useList, useSave } from '../api'
import { AddDialog, Dialog, Form, type Kind } from '../components/form/form'
import { finishDate, monthKey, parseYmd, period } from '../dates'
import {
  Button,
  Card,
  CardTitle,
  Empty,
  LinkButton,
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
  type Tone,
  money,
} from './shared'

type Status = 'on-track' | 'behind' | 'done' | 'no-plan'

const STATUS: Record<Status, { text: string; tone: Tone; color: string }> = {
  'on-track': {
    text: 'On track',
    tone: 'positive',
    color: 'var(--color-secondary)',
  },
  behind: { text: 'Behind', tone: 'warning', color: 'var(--color-warning)' },
  done: { text: 'Reached', tone: 'positive', color: 'var(--color-primary)' },
  'no-plan': {
    text: 'No plan',
    tone: 'neutral',
    color: 'var(--color-chart-transfer)',
  },
}

const monthLabel = (d: Date) =>
  d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })

// Where a goal stands, worked out from its numbers each time. Nothing about progress is stored.
// "Behind" compares months, so finishing in the same month as the target date still counts as on track.
const progress = (g: Goal): { status: Status; note: string } => {
  const left = g.target - g.saved
  if (left <= 0) return { status: 'done', note: 'Goal reached' }
  const finish = finishDate(left, g.monthly)
  if (!finish)
    return { status: 'no-plan', note: 'Set a monthly amount to get a finish date' }
  const due = g.due ? parseYmd(g.due) : null
  return {
    status: due && monthKey(finish) > monthKey(due) ? 'behind' : 'on-track',
    note: due
      ? `due ${monthLabel(due)}, on pace for ${monthLabel(finish)}`
      : `done by ${monthLabel(finish)}`,
  }
}

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(32rem, 100%), 1fr));
  gap: var(--spacing-md);
`

const GoalCard = styled(Card)`
  flex-direction: row;
  align-items: center;
  gap: var(--spacing-lg);
`

const Body = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--spacing-sm);
  min-width: 0;
`

const GoalName = styled.h3`
  font: var(--font-display-sm);
`

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--spacing-sm);
  margin-bottom: var(--spacing-xs);
`

// r = 100 / 2π, so the circumference is exactly 100 and dasharray reads as a percentage.
const Ring = ({ pct, color }: { pct: number; color: string }) => (
  <svg
    viewBox="0 0 36 36"
    width="88"
    height="88"
    role="img"
    aria-label={`${pct}% saved`}
    style={{ flexShrink: 0 }}
  >
    <circle
      cx="18"
      cy="18"
      r="15.9155"
      fill="none"
      stroke="var(--color-border)"
      strokeWidth="3.5"
    />
    <circle
      cx="18"
      cy="18"
      r="15.9155"
      fill="none"
      stroke={color}
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeDasharray={`${pct} 100`}
      transform="rotate(-90 18 18)"
    />
    <text
      x="18"
      y="18"
      textAnchor="middle"
      dominantBaseline="central"
      fill="var(--color-text)"
      fontSize="8"
      fontWeight="700"
    >
      {pct}%
    </text>
  </svg>
)


const Actions = styled.div`
  display: flex;
  gap: var(--spacing-md);
  font-size: var(--font-size-xxs);
`

export const Goals = () => {
  const [adding, setAdding] = useState<Kind | null>(null)
  const [topUp, setTopUp] = useState<Goal | null>(null)
  const goals = useList('goals')
  const budgets = useList('budgets')
  const expenses = useList('expenses')
  const save = useSave('goals')
  if (!goals.data || !budgets.data || !expenses.data)
    return <Pending q={[goals, budgets, expenses]} />

  const saved = goals.data.reduce((sum, g) => sum + g.saved, 0)
  const target = goals.data.reduce((sum, g) => sum + g.target, 0)
  const monthly = goals.data.reduce((sum, g) => sum + g.monthly, 0)
  const reached = goals.data.filter((g) => g.saved >= g.target).length

  // Budgets are monthly, so "spent" is this month's expenses in the category.
  const thisMonth = period('Month')
  const spentOn = (category: string) =>
    expenses.data
      .filter((e) => {
        const t = new Date(e.at)
        return e.category === category && t >= thisMonth.from && t < thisMonth.to
      })
      .reduce((sum, e) => sum + e.amount, 0)

  return (
    <Page>
      <PageHeader
        title="Goals"
        subtitle="What you're saving for, and how close you are."
      >
        <Button type="button" onClick={() => setAdding('goal')}>
          New goal
        </Button>
      </PageHeader>

      <StatGrid>
        <Stat label="Saved so far" value={money(saved)}>
          <Muted>
            of {money(target)} across {goals.data.length}{' '}
            {goals.data.length === 1 ? 'goal' : 'goals'}
          </Muted>
        </Stat>
        <Stat label="Saving per month" value={money(monthly)} />
        <Stat
          label="Goals reached"
          value={`${reached} of ${goals.data.length}`}
        />
      </StatGrid>

      {goals.data.length === 0 ? (
        <Empty>
          No goals yet. Pick something to save for — a trip, a rainy-day fund, a
          deposit — and we'll show how close you are.
        </Empty>
      ) : (
        <Grid>
          {goals.data.map((g) => {
            const { status, note } = progress(g)
            const s = STATUS[status]
            return (
              <GoalCard key={g.id}>
                <Ring
                  pct={Math.min(100, Math.round((g.saved / g.target) * 100))}
                  color={s.color}
                />
                <Body>
                  <GoalName>{g.name}</GoalName>
                  <div>
                    {money(g.saved)} <Muted>of {money(g.target)}</Muted>
                  </div>
                  <Muted>
                    {g.monthly > 0 && `${money(g.monthly)}/mo · `}
                    {note}
                  </Muted>
                  <Pill $tone={s.tone}>{s.text}</Pill>
                  <Actions>
                    {status !== 'done' && (
                      <LinkButton type="button" onClick={() => setTopUp(g)}>
                        Add savings
                      </LinkButton>
                    )}
                    <Remove path="goals" id={g.id} label={g.name} />
                  </Actions>
                </Body>
              </GoalCard>
            )
          })}
        </Grid>
      )}

      <Card>
        <Row>
          <CardTitle>Monthly budgets</CardTitle>
          <Button type="button" onClick={() => setAdding('budget')}>
            Add budget
          </Button>
        </Row>
        {budgets.data.length === 0 ? (
          <Muted>
            No budgets yet. Add a limit for a category to see how this month's
            spending compares.
          </Muted>
        ) : (
          <List>
            {budgets.data.map((b) => {
              const spent = spentOn(b.category)
              const over = spent > b.limit
              const color = over
                ? 'var(--color-negative)'
                : spent / b.limit > 0.85
                  ? 'var(--color-warning)'
                  : 'var(--color-secondary)'
              return (
                <li key={b.id}>
                  <Row>
                    <span>{b.category}</span>
                    <span>
                      {over && (
                        <Pill $tone="negative">
                          Over by {money(spent - b.limit)}
                        </Pill>
                      )}{' '}
                      <strong>{money(spent)}</strong>{' '}
                      <Muted>of {money(b.limit)}</Muted>{' '}
                      <Remove
                        path="budgets"
                        id={b.id}
                        label={`${b.category} budget`}
                      />
                    </span>
                  </Row>
                  <Progress
                    value={spent}
                    max={b.limit}
                    color={color}
                    label={`${b.category} budget used`}
                  />
                </li>
              )
            })}
          </List>
        )}
      </Card>

      {adding && <AddDialog kind={adding} onClose={() => setAdding(null)} />}

      {topUp && (
        <Dialog title={`Add to ${topUp.name}`} onClose={() => setTopUp(null)}>
          <Form
            fields={[{ name: 'amount', label: 'Amount saved', type: 'number' }]}
            submit="Add savings"
            onSubmit={async (v) => {
              // Rounded to cents so 0.1 + 0.2 doesn't get stored as 0.30000000000000004.
              const saved = Math.round((topUp.saved + +v.amount) * 100) / 100
              await save.mutateAsync({ ...topUp, saved })
              setTopUp(null)
            }}
          />
        </Dialog>
      )}
    </Page>
  )
}
