import styled from 'styled-components'
import { Nav } from './components/nav/Nav'
import { Footer } from './components/footer/footer'
import { Costs } from './pages/costs'
import { Goals } from './pages/goals'
import { Hub } from './pages/hub'

// Nav links are plain <a href>, so a page load picks the page. Swap for a router once pages need client-side navigation.
const PAGES: Record<string, () => React.JSX.Element> = {
  '/hub': Hub,
  '/goals': Goals,
  '/costs': Costs,
}

const Container = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
`

const Main = styled.main`
  display: flex;
  flex-grow: 1;
  background-color: var(--color-background);
`

export const App = () => {
  const CurrentPage = PAGES[location.pathname.replace(/\/$/, '')] ?? Hub

  return (
    <Container>
      <Nav />

      <Main>
        <CurrentPage />
      </Main>

      <Footer />
    </Container>
  )
}
