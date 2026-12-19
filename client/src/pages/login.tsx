import { type FormEvent, useState } from 'react'
import styled from 'styled-components'
import { useLogin } from '../auth'
import { Button, Card, Muted, Page, PageHeader } from './shared'

// Page fills the space between Nav and Footer, so centering its content centers the form on both axes.
const CenteredPage = styled(Page)`
  align-items: center;
  justify-content: center;
`

const Column = styled.div`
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

const Field = styled.label`
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
`

const TextInput = styled.input`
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

const CheckRow = styled.label`
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  color: var(--color-text-muted);
  font-size: var(--font-size-xs);
  cursor: pointer;

  input {
    width: 1.6rem;
    height: 1.6rem;
    accent-color: var(--color-primary);
  }
`

const ErrorText = styled.p`
  color: var(--color-negative-text);
`

const LinkButton = styled.button`
  padding: 0;
  background: none;
  border: 0;
  color: var(--color-primary);
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
`

export const Login = () => {
  const [create, setCreate] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const login = useLogin()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    login.mutate({ email, password, create, remember })
  }

  const label = create ? 'Create account' : 'Sign in'

  return (
    <CenteredPage>
      <Column>
        <PageHeader
          title={label}
          subtitle="Sign in to see your costs and goals."
        />

        <Card as="form" onSubmit={submit}>
          <Field>
            Email
            <TextInput
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>

          <Field>
            Password
            <TextInput
              type="password"
              autoComplete={create ? 'new-password' : 'current-password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {create && (
              <Muted>
                At least 8 characters, including a digit or a symbol.
              </Muted>
            )}
          </Field>

          <CheckRow>
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
            />
            Remember me
          </CheckRow>

          {login.error && (
            <ErrorText role="alert">{login.error.message}</ErrorText>
          )}

          <Button type="submit" disabled={login.isPending}>
            {login.isPending ? 'One moment…' : label}
          </Button>

          <Muted>
            {create ? 'Already have an account? ' : 'New here? '}
            <LinkButton
              type="button"
              onClick={() => {
                setCreate(!create)
                login.reset()
              }}
            >
              {create ? 'Sign in' : 'Create an account'}
            </LinkButton>
          </Muted>
        </Card>
      </Column>
    </CenteredPage>
  )
}
