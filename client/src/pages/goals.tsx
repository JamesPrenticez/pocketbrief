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
  Stat,
  StatGrid,
  type Tone,
  money,
} from './shared'

type Status = 'on-track' | 'behind' | 'done'

const STATUS: Record<Status, { text: string; tone: Tone; color: string }> = {
  'on-track': {
    text: 'On track',
    tone: 'positive',
    color: 'var(--color-secondary)',
  },
  behind: { text: 'Behind', tone: 'warning', color: 'var(--color-warning)' },
  done: { text: 'Reached', tone: 'positive', color: 'var(--color-primary)' },
}

// Mock data: replace with the real API.
const GOALS: {
  name: string
  saved: number
  target: number
  monthly: number
  status: Status
  note: string
}[] = [
  {
    name: 'Emergency fund',
    saved: 4200,
    target: 6000,
    monthly: 300,
    status: 'on-track',
    note: 'done by Jun 2027',
  },
  {
    name: 'Japan trip',
    saved: 1850,
    target: 4500,
    monthly: 250,
    status: 'behind',
    note: 'due Sep 2027, on pace for Nov',
  },
  {
    name: 'House deposit',
    saved: 12800,
    target: 60000,
    monthly: 900,
    status: 'on-track',
    note: 'done by May 2031',
  },
  {
    name: 'New laptop',
    saved: 1800,
    target: 1800,
    monthly: 0,
    status: 'done',
    note: 'reached 12 Nov 2026',
  },
]

const BUDGETS: [category: string, spent: number, limit: number][] = [
  ['Groceries', 412, 500],
  ['Eating out', 236, 200],
  ['Transport', 148, 220],
  ['Fun', 96, 150],
  ['Bills', 1210, 1300],
]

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

export const Goals = () => {
  const saved = GOALS.reduce((sum, g) => sum + g.saved, 0)
  const target = GOALS.reduce((sum, g) => sum + g.target, 0)
  const monthly = GOALS.reduce((sum, g) => sum + g.monthly, 0)
  const reached = GOALS.filter((g) => g.status === 'done').length

  return (
    <Page>
      <PageHeader
        title="Goals"
        subtitle="What you're saving for, and how close you are."
      >
        <Button type="button">New goal</Button>
      </PageHeader>

      <StatGrid>
        <Stat label="Saved so far" value={money(saved)}>
          <Muted>
            of {money(target)} across {GOALS.length} goals
          </Muted>
        </Stat>
        <Stat label="Saving per month" value={money(monthly)} />
        <Stat label="Goals reached" value={`${reached} of ${GOALS.length}`} />
      </StatGrid>

      <Grid>
        {GOALS.map((g) => {
          const s = STATUS[g.status]
          return (
            <GoalCard key={g.name}>
              <Ring
                pct={Math.round((g.saved / g.target) * 100)}
                color={s.color}
              />
              <Body>
                <GoalName>{g.name}</GoalName>
                <div>
                  {money(g.saved)} <Muted>of {money(g.target)}</Muted>
                </div>
                <Muted>
                  {g.monthly > 0 && `${money(g.monthly)}/mo · `}
                  {g.note}
                </Muted>
                <Pill $tone={s.tone}>{s.text}</Pill>
              </Body>
            </GoalCard>
          )
        })}
      </Grid>

      <Card>
        <CardTitle>Monthly budgets</CardTitle>
        <List>
          {BUDGETS.map(([category, spent, limit]) => {
            const over = spent > limit
            const color = over
              ? 'var(--color-negative)'
              : spent / limit > 0.85
                ? 'var(--color-warning)'
                : 'var(--color-secondary)'
            return (
              <li key={category}>
                <Row>
                  <span>{category}</span>
                  <span>
                    {over && (
                      <Pill $tone="negative">
                        Over by {money(spent - limit)}
                      </Pill>
                    )}{' '}
                    <strong>{money(spent)}</strong>{' '}
                    <Muted>of {money(limit)}</Muted>
                  </span>
                </Row>
                <Progress
                  value={spent}
                  max={limit}
                  color={color}
                  label={`${category} budget used`}
                />
              </li>
            )
          })}
        </List>
      </Card>
    </Page>
  )
}
