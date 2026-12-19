import { useState, useSyncExternalStore } from 'react'
import styled from 'styled-components'
import { useList } from '../api'
import { useFinishSetup, useMe } from '../auth'
import { CostPicker } from '../components/cost-picker/cost-picker'
import { EditDialog, EntityForm, KINDS, type Kind, type Row } from '../components/form/form'
import {
  Button,
  Card,
  CardTitle,
  CenteredPage,
  Column,
  ErrorText,
  LinkButton,
  List,
  Muted,
  PageHeader,
  Remove,
  money,
} from './shared'

// Order matters: costs first (the thing people know best), the first expense last so the Hub has something to show.
const STEPS: { kind: Kind; tab: string; title: string; text: string }[] = [
  {
    kind: 'cost',
    tab: 'Costs',
    title: 'Your recurring costs',
    text: 'Tap the ones you pay each month. Nudge the estimate with − and + first, search for anything not shown, or add your own.',
  },
  {
    kind: 'budget',
    tab: 'Budgets',
    title: 'Monthly budgets',
    text: 'Set a limit for the categories you want to keep an eye on. The Hub measures your spending against these.',
  },
  {
    kind: 'goal',
    tab: 'Goals',
    title: 'Something to save for',
    text: 'A trip, a rainy-day fund, a deposit. Set a target and what you can put away each month.',
  },
  {
    kind: 'expense',
    tab: 'Expense',
    title: 'Log an expense',
    text: 'Add something you bought recently. After this, the Hub shows your real numbers.',
  },
]

// The step lives in the URL hash (#budget), so the browser's Back button, a reload and a link all land on the right step.
const subscribe = (notify: () => void) => {
  addEventListener('hashchange', notify)
  return () => removeEventListener('hashchange', notify)
}
const stepFromHash = () => STEPS.findIndex((s) => s.kind === location.hash.slice(1)) // -1 = welcome
const goTo = (i: number) => {
  location.hash = i < 0 ? '' : STEPS[i].kind
}

const Tabs = styled.nav`
  display: grid;
  grid-template-columns: repeat(${STEPS.length}, minmax(0, 1fr));
  gap: var(--spacing-xs);
`

const Tab = styled.button<{ $on: boolean }>`
  padding: var(--spacing-sm) var(--spacing-xs);
  background: ${({ $on }) => ($on ? 'var(--color-primary)' : 'var(--color-surface)')};
  border: var(--border-thickness) solid ${({ $on }) => ($on ? 'var(--color-primary)' : 'var(--color-border)')};
  border-radius: var(--border-radius-md);
  color: ${({ $on }) => ($on ? 'var(--color-on-primary)' : 'var(--color-text-muted)')};
  font-size: var(--font-size-xxs);
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
`

const Line = styled.li`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--spacing-md);
`

const Buttons = styled.span`
  display: flex;
  gap: var(--spacing-md);
  white-space: nowrap;
`

const label = (r: Row) => ('name' in r ? r.name : r.category)
const detail = (r: Row) =>
  'limit' in r
    ? `${money(r.limit)}/month`
    : 'target' in r
      ? `${money(r.saved)} of ${money(r.target)}`
      : 'every' in r
        ? `${money(r.amount, true)}/${r.every}`
        : money(r.amount, true)

const Actions = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
`

// One screen per kind. The form is the same one the "Add" buttons open, just inline.
const Step = ({ index, canBack, onNext }: { index: number; canBack: boolean; onNext: () => void }) => {
  const s = STEPS[index]
  const { data } = useList(KINDS[s.kind].path)
  const added: Row[] = data ?? []
  const [editing, setEditing] = useState<Row | null>(null)
  const last = index === STEPS.length - 1

  return (
    <>
      {s.kind === 'cost' ? (
        <CostPicker />
      ) : (
        <Card>
          <EntityForm kind={s.kind} onDone={() => {}} />
        </Card>
      )}
      {added.length > 0 && (
        <Card>
          <CardTitle>Added so far</CardTitle>
          <List>
            {added.map((r) => (
              <Line key={r.id}>
                <span>
                  {label(r)} <Muted>{detail(r)}</Muted>
                </span>
                <Buttons>
                  <LinkButton type="button" aria-label={`Edit ${label(r)}`} onClick={() => setEditing(r)}>
                    Edit
                  </LinkButton>
                  <Remove path={KINDS[s.kind].path} id={r.id} label={label(r)} />
                </Buttons>
              </Line>
            ))}
          </List>
        </Card>
      )}
      {editing && <EditDialog kind={s.kind} row={editing} onClose={() => setEditing(null)} />}
      <Actions>
        {canBack ? (
          <LinkButton type="button" onClick={() => goTo(index - 1)}>
            Back
          </LinkButton>
        ) : (
          <span />
        )}
        <Button type="button" onClick={onNext}>
          {last ? 'Finish' : added.length ? 'Next' : 'Skip this step'}
        </Button>
      </Actions>
    </>
  )
}

export const Setup = () => {
  const { data: me } = useMe()
  const finish = useFinishSetup()
  // Reopened after finishing: no welcome screen, it starts on the first step.
  const returning = !!me?.onboarded
  const hashStep = useSyncExternalStore(subscribe, stepFromHash)
  const step = returning ? Math.max(0, hashStep) : hashStep
  const s = STEPS[step]

  // On /setup there's no page they came from (unlike Skip on /goals, which just reveals /goals), so leaving goes to the Hub.
  const leave = () => location.pathname.replace(/\/$/, '') === '/setup' && location.assign('/hub')
  const done = () => (returning ? leave() : finish.mutateAsync().then(leave, () => {})) // a failure shows below

  return (
    <CenteredPage>
      <Column>
        <PageHeader
          title={s ? s.title : 'Welcome to Pocketbrief'}
          subtitle={
            s
              ? s.text
              : 'A couple of minutes now, and your Hub shows real numbers instead of an empty page.'
          }
        />

        {s ? (
          <>
            <Tabs aria-label="Setup steps">
              {STEPS.map((t, i) => (
                <Tab key={t.kind} type="button" $on={i === step} aria-current={i === step ? 'step' : undefined} onClick={() => goTo(i)}>
                  {t.tab}
                </Tab>
              ))}
            </Tabs>
            <Step key={step} index={step} canBack={step > (returning ? 0 : -1)} onNext={() => (step === STEPS.length - 1 ? done() : goTo(step + 1))} />
          </>
        ) : (
          <Card>
            <List>
              <li>
                <strong>Costs</strong> <Muted>are bills and subscriptions that repeat. We work out what's due next.</Muted>
              </li>
              <li>
                <strong>Budgets</strong> <Muted>are monthly limits per category.</Muted>
              </li>
              <li>
                <strong>Goals</strong> <Muted>track what you're saving for, and when you'll get there.</Muted>
              </li>
              <li>
                <strong>Expenses</strong> <Muted>are what you spend day to day. The Hub shows them by day, week, month and year.</Muted>
              </li>
            </List>
            <Button type="button" onClick={() => goTo(0)}>
              Start setup
            </Button>
          </Card>
        )}

        {finish.isError && <ErrorText role="alert">Could not finish setup. Try again.</ErrorText>}
        <Muted style={{ textAlign: 'center' }}>
          {returning ? (
            <>
              <LinkButton type="button" onClick={leave}>
                Back to the Hub
              </LinkButton>{' '}
              — everything here saves as you go.
            </>
          ) : (
            <>
              <LinkButton type="button" disabled={finish.isPending} onClick={done}>
                Skip setup
              </LinkButton>{' '}
              — you can add all of this later from each page.
            </>
          )}
        </Muted>
      </Column>
    </CenteredPage>
  )
}
