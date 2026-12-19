import { type FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import styled from 'styled-components'
import { type Draft, type Rows, useSave } from '../../api'
import { localInput, ymd } from '../../dates'
import { Button, CATEGORIES, ErrorText, Field, LinkButton, Muted, TextInput } from '../../pages/shared'

export interface FieldSpec {
  name: string
  label: string
  type?: 'text' | 'number' | 'date' | 'datetime-local' | 'select'
  options?: readonly string[] // for type 'select'
  value?: string // starting value
  required?: boolean // default true
  min?: number // for type 'number', default 0.01
  hint?: string
}
type Values = Record<string, string>

const FormBox = styled.form`
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
`

// Fields are uncontrolled: the browser holds what's typed and we read it all at once on submit.
// Native inputs also give us the keyboard, the date pickers and the required/min checks for free.
export const Form = ({
  fields,
  submit,
  onSubmit,
}: {
  fields: FieldSpec[]
  submit: string
  onSubmit: (values: Values) => Promise<unknown>
}) => {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const run = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setPending(true)
    setError('')
    try {
      await onSubmit(Object.fromEntries(new FormData(e.currentTarget)) as Values)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setPending(false)
    }
  }

  return (
    <FormBox onSubmit={run}>
      {fields.map((f, i) => (
        <Field key={f.name}>
          {f.label}
          {f.type === 'select' ? (
            <TextInput as="select" name={f.name} defaultValue={f.value} autoFocus={i === 0}>
              {f.options?.map((o) => <option key={o}>{o}</option>)}
            </TextInput>
          ) : (
            <TextInput
              name={f.name}
              type={f.type ?? 'text'}
              required={f.required ?? true}
              defaultValue={f.value}
              autoFocus={i === 0}
              maxLength={f.type ? undefined : 80}
              min={f.type === 'number' ? (f.min ?? 0.01) : undefined}
              step={f.type === 'number' ? '0.01' : undefined}
            />
          )}
          {f.hint && <Muted>{f.hint}</Muted>}
        </Field>
      ))}
      {error && <ErrorText role="alert">{error}</ErrorText>}
      <Button type="submit" disabled={pending}>
        {pending ? 'Saving…' : submit}
      </Button>
    </FormBox>
  )
}

// Native <dialog> + showModal() gives the focus trap, Escape to close, the backdrop and inert page behind it.
const Modal = styled.dialog`
  box-sizing: border-box; /* the project's reset doesn't cover <dialog>, and padding would push it off a phone screen */
  width: min(44rem, calc(100vw - 2 * var(--spacing-md)));
  margin: auto;
  padding: var(--spacing-lg);
  background: var(--color-surface);
  border: var(--border-thickness) solid var(--color-border);
  border-radius: var(--border-radius-lg);
  color: var(--color-text);

  &::backdrop {
    background: rgb(23 42 34 / 0.45);
  }
`

const Head = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--spacing-md);
  margin-bottom: var(--spacing-md);

  h2 {
    font: var(--font-display-sm);
  }
`

// Mount it to open it. onClose fires for Escape and Cancel, and the page unmounts it.
export const Dialog = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal() // StrictMode runs this twice in dev
  }, [])
  return (
    <Modal ref={ref} onClose={onClose}>
      <Head>
        <h2>{title}</h2>
        <LinkButton type="button" onClick={onClose}>
          Cancel
        </LinkButton>
      </Head>
      {children}
    </Modal>
  )
}

const category = { name: 'category', label: 'Category', type: 'select', options: CATEGORIES } as const
const amount = { name: 'amount', label: 'Amount', type: 'number' } as const
const text = (name: string, label: string) => ({ name, label })

// One entry per thing the user can add: where it goes, what to ask, and how the answers become a row.
// Fields are a function so defaults like "now" are fresh each time the form opens.
export const KINDS = {
  expense: {
    path: 'expenses',
    title: 'New expense',
    submit: 'Add expense',
    fields: (): FieldSpec[] => [
      text('name', 'What was it?'),
      category,
      amount,
      { name: 'at', label: 'When', type: 'datetime-local', value: localInput(new Date()) },
    ],
    // The server stores an instant; the browser reads it back in the user's own timezone.
    body: (v: Values): Draft => ({ name: v.name, category: v.category, amount: +v.amount, at: new Date(v.at).toISOString() }),
  },
  cost: {
    path: 'costs',
    title: 'New recurring cost',
    submit: 'Add cost',
    fields: (): FieldSpec[] => [
      text('name', 'Name'),
      { ...category, value: 'Bills' }, // bills are the common case, so don't default them to Groceries
      amount,
      { name: 'every', label: 'How often', type: 'select', options: ['month', 'week', 'year'], value: 'month' },
      { name: 'start', label: 'Next due', type: 'date', value: ymd(new Date()), hint: 'Later dates roll forward by themselves.' },
    ],
    // No paidMonth: a new cost starts unpaid by default, and an edit (which spreads the old row first) keeps its paid state.
    body: (v: Values): Draft => ({ name: v.name, category: v.category, amount: +v.amount, every: v.every, start: v.start }),
  },
  goal: {
    path: 'goals',
    title: 'New goal',
    submit: 'Add goal',
    fields: (): FieldSpec[] => [
      text('name', 'What are you saving for?'),
      { name: 'target', label: 'Target', type: 'number' },
      { name: 'saved', label: 'Saved so far', type: 'number', min: 0, value: '0' },
      { name: 'monthly', label: 'Saving per month', type: 'number', min: 0, value: '0' },
      { name: 'due', label: 'Target date (optional)', type: 'date', required: false },
    ],
    body: (v: Values): Draft => ({ name: v.name, target: +v.target, saved: +v.saved, monthly: +v.monthly, due: v.due || null }),
  },
  budget: {
    path: 'budgets',
    title: 'New monthly budget',
    submit: 'Add budget',
    fields: (): FieldSpec[] => [category, { name: 'limit', label: 'Monthly limit', type: 'number' }],
    body: (v: Values): Draft => ({ category: v.category, limit: +v.limit }),
  },
} satisfies Record<string, { path: keyof Rows; title: string; submit: string; fields: () => FieldSpec[]; body: (v: Values) => Draft }>

export type Kind = keyof typeof KINDS
export type Row = Rows[keyof Rows]

// A saved row back into what the inputs expect: the stored instant becomes local time, null becomes empty.
const editValue = (name: string, row: Row) => {
  const v = (row as unknown as Record<string, unknown>)[name]
  return v == null ? '' : name === 'at' ? localInput(new Date(v as string)) : String(v)
}

// With a row it edits that row (PUT, same fields, its own values); without one it adds.
const KindForm = ({ kind, row, onSaved }: { kind: Kind; row?: Row; onSaved: () => void }) => {
  const k = KINDS[kind]
  const save = useSave(k.path)
  const fields = useMemo(() => k.fields().map((f) => (row ? { ...f, value: editValue(f.name, row) } : f)), [k, row])
  return (
    <Form
      fields={fields}
      submit={row ? 'Save changes' : k.submit}
      onSubmit={async (v) => {
        await save.mutateAsync(row ? { ...row, ...k.body(v) } : k.body(v))
        onSaved()
      }}
    />
  )
}

// After each save the form remounts (new key): fields clear and defaults like "now" refresh, ready for another.
export const EntityForm = ({ kind, row, onDone }: { kind: Kind; row?: Row; onDone: () => void }) => {
  const [round, setRound] = useState(0)
  return (
    <KindForm
      key={round}
      kind={kind}
      row={row}
      onSaved={() => {
        setRound((n) => n + 1)
        onDone()
      }}
    />
  )
}

export const AddDialog = ({ kind, onClose }: { kind: Kind; onClose: () => void }) => (
  <Dialog title={KINDS[kind].title} onClose={onClose}>
    <EntityForm kind={kind} onDone={onClose} />
  </Dialog>
)

export const EditDialog = ({ kind, row, onClose }: { kind: Kind; row: Row; onClose: () => void }) => (
  <Dialog title={`Edit ${kind}`} onClose={onClose}>
    <EntityForm kind={kind} row={row} onDone={onClose} />
  </Dialog>
)
