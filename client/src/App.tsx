import styled from 'styled-components'
import { Nav } from './components/nav/Nav'
import { Footer } from './components/footer/footer'
import { useMe } from './auth'
import { Costs } from './pages/costs'
import { Goals } from './pages/goals'
import { Hub } from './pages/hub'
import { Login } from './pages/login'
import { Setup } from './pages/setup'

// Nav links are plain <a href>, so a page load picks the page. Swap for a router once pages need client-side navigation.
const PAGES: Record<string, () => React.JSX.Element> = {
  '/hub': Hub,
  '/goals': Goals,
  '/costs': Costs,
  '/setup': Setup, // new users get it automatically; everyone else can reopen it to add or fix things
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
  const { data: me } = useMe()
  const CurrentPage = PAGES[location.pathname.replace(/\/$/, '')] ?? Hub

  // Still asking the server who we are; render nothing so a logged-in user doesn't see the login form flash.
  if (me === undefined) return null

  return (
    <Container>
      <Nav />

      {/* Signed out -> login. Signed in but new -> setup tutorial (skippable). Otherwise the page. */}
      <Main>{!me ? <Login /> : !me.onboarded ? <Setup /> : <CurrentPage />}</Main>

      <Footer />
    </Container>
  )
}
