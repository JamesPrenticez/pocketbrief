import type { ReactNode } from 'react'
import styled from 'styled-components'
import { type Rows, useRemove } from '../api'

// One place to change currency/locale once there's a real user setting.
export const money = (n: number, cents = false) =>
  n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  })

// ponytail: fixed list so budgets and spending always agree on spelling. Custom categories later = free text + a datalist.
export const CATEGORIES = [
  'Groceries',
  'Eating out',
  'Transport',
  'Bills',
  'Housing',
  'Utilities',
  'Insurance',
  'Health',
  'Subscriptions',
  'Fun',
  'Other',
]

// Chart colours. A category keeps the same colour everywhere, picked by its place in CATEGORIES.
const SERIES = [
  'var(--color-primary)',
  'var(--color-chart-transfer)',
  'var(--color-warning)',
  'var(--color-secondary)',
  'var(--color-chart-spending)',
  'var(--color-negative-accent)',
]
export const categoryColour = (category: string) =>
  SERIES[Math.max(0, CATEGORIES.indexOf(category)) % SERIES.length]

// Body text is bold with line-height 100% globally, so pages reset that once here.
export const Page = styled.div`
  flex: 1;
  min-width: 0;
  max-width: 120rem;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-lg);
  padding: var(--spacing-lg) var(--spacing-md) var(--spacing-xxl);
  color: var(--color-text);
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-normal);
  line-height: 1.4;
  font-variant-numeric: tabular-nums;

  @media (min-width: 768px) {
    padding-inline: var(--spacing-xxl);
  }
`

const Header = styled.header`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--spacing-md);
`

const Title = styled.h1`
  color: var(--color-primary);
  font: var(--font-display-xl);
`

const Subtitle = styled.p`
  margin-top: var(--spacing-sm);
  color: var(--color-text-muted);
`

export const PageHeader = ({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children?: ReactNode
}) => (
  <Header>
    <div>
      <Title>{title}</Title>
      <Subtitle>{subtitle}</Subtitle>
    </div>
    {children}
  </Header>
)

export const Button = styled.button`
  height: var(--height-control);
  padding: 0 var(--spacing-md);
  background: var(--color-primary);
  border: 0;
  border-radius: var(--border-radius-md);
  color: var(--color-on-primary);
  font-size: var(--font-size-xs);
  cursor: pointer;

  &:hover {
    background: var(--color-primary-hover);
  }

  &:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
`

export const Card = styled.section`
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
  padding: var(--spacing-md) var(--spacing-lg);
  background: var(--color-surface);
  border: var(--border-thickness) solid var(--color-border);
  border-radius: var(--border-radius-lg);

  @media (max-width: 767px) {
    padding: var(--spacing-md);
  }
`

export const CardTitle = styled.h2`
  color: var(--color-text-muted);
  font: var(--font-display-xs);
`

export const TONES = {
  neutral: ['var(--color-primary-accent)', 'var(--color-primary)'],
  positive: ['var(--color-positive-surface)', 'var(--color-positive)'],
  warning: ['var(--color-warning-surface)', 'var(--color-warning)'],
  negative: ['var(--color-negative-surface)', 'var(--color-negative-text)'],
} as const
export type Tone = keyof typeof TONES

export const Pill = styled.span<{ $tone?: Tone }>`
  display: inline-flex;
  align-self: flex-start;
  padding: var(--spacing-xs) var(--spacing-sm);
  border-radius: 99rem;
  background: ${({ $tone = 'neutral' }) => TONES[$tone][0]};
  color: ${({ $tone = 'neutral' }) => TONES[$tone][1]};
  font-size: var(--font-size-xxs);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
`

const Track = styled.div`
  height: 0.8rem;
  border-radius: 99rem;
  background: var(--color-border);
  overflow: hidden;
`

export const Progress = ({
  value,
  max,
  color = 'var(--color-secondary)',
  label,
}: {
  value: number
  max: number
  color?: string
  label: string
}) => (
  <Track
    role="progressbar"
    aria-label={label}
    aria-valuemin={0}
    aria-valuemax={max}
    aria-valuenow={value}
  >
    <div
      style={{
        width: `${max > 0 ? Math.min(100, (value / max) * 100) : 0}%`,
        height: '100%',
        borderRadius: 'inherit',
        background: color,
      }}
    />
  </Track>
)

export const StatGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(24rem, 1fr));
  gap: var(--spacing-md);
`

const StatCard = styled(Card)`
  gap: var(--spacing-sm);
`

const StatValue = styled.p`
  font: var(--font-display-xxl);
`

export const Stat = ({
  label,
  value,
  children,
}: {
  label: string
  value: string
  children?: ReactNode
}) => (
  <StatCard>
    <CardTitle as="p">{label}</CardTitle>
    <StatValue>{value}</StatValue>
    {children}
  </StatCard>
)

export const List = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
  list-style: none;
`

export const Muted = styled.span`
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
`

// Page-sized layout for screens with no data around them (sign in, setup): centred between Nav and Footer.
export const CenteredPage = styled(Page)`
  align-items: center;
  justify-content: center;
`

export const Column = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--spacing-lg);
  width: 100%;
  max-width: 44rem;

  & > header {
    justify-content: center; /* PageHeader's title block */
    text-align: center;
  }
`

export const Field = styled.label`
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
`

// Also used as <TextInput as="select">
export const TextInput = styled.input`
  height: var(--height-control);
  padding: 0 var(--spacing-sm);
  background: var(--color-background);
  border: var(--border-thickness) solid var(--color-border);
  border-radius: var(--border-radius-md);
  color: var(--color-text);
  font: inherit;

  &:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
`

export const ErrorText = styled.p`
  color: var(--color-negative-text);
`

export const LinkButton = styled.button`
  padding: 0;
  background: none;
  border: 0;
  color: var(--color-primary);
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
`

const DangerLink = styled(LinkButton)`
  color: var(--color-negative-text);
  font-size: var(--font-size-xxs);
`

// Deletes one row after a native confirm(). The list refetches itself, so there's nothing else to do.
export const Remove = ({
  path,
  id,
  label,
}: {
  path: keyof Rows
  id: number
  label: string
}) => {
  const remove = useRemove(path)
  return (
    <DangerLink
      type="button"
      aria-label={`Remove ${label}`}
      disabled={remove.isPending}
      onClick={() => confirm(`Remove ${label}?`) && remove.mutate(id)}
    >
      Remove
    </DangerLink>
  )
}

// What a page shows while its lists load, or if they fail.
export const Pending = ({ q }: { q: { isError: boolean }[] }) => (
  <Page>
    <Muted>
      {q.some((x) => x.isError)
        ? 'Could not load your data. Refresh to try again.'
        : 'Loading…'}
    </Muted>
  </Page>
)

export const Empty = ({ children }: { children: ReactNode }) => (
  <Card>
    <Muted>{children}</Muted>
  </Card>
)
