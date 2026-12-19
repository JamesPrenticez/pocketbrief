import { useQuery } from '@tanstack/react-query'
import styled from 'styled-components'
import { Button } from '@ui-kit'
import { useCounter } from './store.ts'

const Page = styled.main`
  min-height: 100vh;
  padding: var(--spacing-xl) var(--spacing-md);
  background: var(--color-arena);
  color: var(--color-bone);
  font: var(--font-text-base);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--spacing-md);
`

const Title = styled.h1`
  font-size: var(--font-size-xl);
  color: var(--color-primary);
`

const Row = styled.div`
  display: flex;
  gap: var(--spacing-sm);
`

export default function App() {
  const { count, inc } = useCounter()
  const ping = useQuery({
    queryKey: ['ping'],
    queryFn: async () => {
      const res = await fetch('/api/ping')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return (await res.json()) as { message: string; time: string }
    },
  })

  return (
    <Page>
      <Title>pocketbrief</Title>
      <Row>
        <Button onClick={inc}>Clicked {count}</Button>
        <Button variant="secondary" onClick={() => ping.refetch()}>Ping API</Button>
        <Button variant="negative">Danger</Button>
      </Row>
      <p>
        {ping.isPending && 'Calling the API…'}
        {ping.isError && `API error: ${ping.error.message} (is the server running?)`}
        {ping.data && `${ping.data.message} @ ${ping.data.time}`}
      </p>
    </Page>
  )
}

