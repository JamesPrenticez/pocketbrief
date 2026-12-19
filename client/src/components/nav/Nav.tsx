import { useRef, useState } from 'react'
import styled from 'styled-components'
import { ICONS } from '@icons'
import { useClickOutside } from '@game-utils/use-click-outside'
import { useLogout, useMe } from '../../auth'
import { Avatar } from '../avatar/avatar'

// Mobile: logo + avatar on row one, links on their own row. Desktop: everything on one line.
const StyledNav = styled.nav`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  padding: var(--spacing-sm) var(--spacing-md) 0;
  background: var(--color-surface);
  border-bottom: var(--border-thickness) solid var(--color-border);

  @media (min-width: 768px) {
    flex-wrap: nowrap;
    height: calc(var(--height-control) * 2);
    padding: 0 var(--spacing-md);
  }
`

// Desktop: margin-left: auto on Links and UserMenu splits the free space between them
const Links = styled.div`
  order: 1; /* after UserMenu, so it wraps to the second row */
  flex-basis: 100%;
  display: flex;
  justify-content: space-around;
  gap: var(--spacing-lg);
  margin-top: var(--spacing-sm);
  border-top: var(--border-thickness) solid var(--color-border);

  @media (min-width: 768px) {
    order: 0;
    flex-basis: auto;
    margin: 0 0 0 auto;
    border-top: 0;
  }
`

// Underline grows left-to-right on hover/focus (same trick as datacom.com)
const NavLink = styled.a`
  padding: var(--spacing-xs) 0;
  color: var(--color-primary);
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-semibold);
  text-decoration: none;
  background-image:
    linear-gradient(transparent, transparent),
    linear-gradient(var(--color-primary-hover), var(--color-primary-hover));
  background-size:
    100% 1px,
    0 1px;
  background-position:
    100% 100%,
    0 100%;
  background-repeat: no-repeat;
  transition: background-size 0.1s linear;

  @media (max-width: 767px) {
    display: flex;
    align-items: center;
    min-height: var(--height-control); /* thumb-sized tap target */
  }

  &:hover,
  &:focus-visible {
    background-size:
      100% 1px,
      100% 1px;
  }

  &:focus-visible {
    outline: none;
  }
`

// Owns the focus ring so it hugs the whole logo + wordmark
const LogoWrapper = styled.div`
  border-radius: var(--border-radius-md);
  &:has(:focus-visible) {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
`

const Logo = styled.a`
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  height: var(--height-control);
  color: var(--color-primary);
  font: var(--font-display-md);
  text-decoration: none;

  &:hover {
    color: var(--color-primary-hover);
  }

  &:focus-visible {
    outline: none;
  }

  svg {
    height: 100%;
    width: auto;
  }
`

const UserButton = styled.button`
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  padding: var(--spacing-xs) var(--spacing-sm);
  background: none;
  border: 0;
  border-radius: var(--border-radius-md);
  color: var(--color-text);
  font-size: var(--font-size-xs);
  cursor: pointer;

  &:hover {
    background: var(--color-primary-accent);
  }

  &:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: 2px;
  }
`

// Avatar only on mobile; the button keeps its accessible name via aria-label
const UserName = styled.span`
  @media (max-width: 767px) {
    display: none;
  }
`

const UserMenu = styled.div`
  position: relative;
  margin-left: auto;
`

const Menu = styled.div`
  position: absolute;
  top: calc(100% + var(--spacing-xs));
  right: 0;
  z-index: 10;
  min-width: 100%;
  display: flex;
  flex-direction: column;
  padding: var(--spacing-xs);
  background: var(--color-surface);
  border: var(--border-thickness) solid var(--color-border);
  border-radius: var(--border-radius-md);
  box-shadow: 0 0.4rem 1.6rem rgb(23 42 34 / 0.15);
`

const MenuItem = styled.button`
  padding: var(--spacing-sm) var(--spacing-md);
  background: none;
  border: 0;
  border-radius: var(--border-radius-sm);
  color: var(--color-text);
  font-size: var(--font-size-xs);
  text-align: left;
  text-decoration: none; /* also rendered as a link */
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    background: var(--color-primary-accent);
  }

  /* &:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: -2px;
  } */

  &[data-danger] {
    color: var(--color-negative-text);
  }
`

const Divider = styled.hr`
  width: 100%;
  margin: var(--spacing-xs) 0;
  border: 0;
  border-top: var(--border-thickness) solid var(--color-border);
`

export const Nav = () => {
  const { data: me } = useMe()
  const logout = useLogout()
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const close = () => setOpen(false)

  // Trigger and menu share menuRef, so clicking the trigger counts as "inside" and only its onClick toggles.
  useClickOutside(menuRef, close)

  return (
    <StyledNav>
      <LogoWrapper>
        <Logo href="/">
          {ICONS.LogoIcon}
          Pocketbrief
        </Logo>
      </LogoWrapper>

      {/* Logged out: just the logo, the login form is the only page. */}
      {me && (
        <>
          <Links>
            <NavLink href="/hub">Hub</NavLink>
            <NavLink href="/goals">Goals</NavLink>
            <NavLink href="/costs">Costs</NavLink>
          </Links>

          <UserMenu
            ref={menuRef}
            onKeyDown={(e) => e.key === 'Escape' && close()}
          >
            <UserButton
              type="button"
              aria-label={me.email}
              aria-expanded={open}
              aria-controls="user-menu"
              onClick={() => setOpen((o) => !o)}
            >
              <Avatar seed={me.email} />
              <UserName>{me.email}</UserName>
            </UserButton>
            {open && (
              <Menu id="user-menu">
                {/* next: Settings once there's a settings page */}
                <MenuItem as="a" href="/setup">
                  Setup
                </MenuItem>
                <MenuItem type="button" onClick={close}>
                  Settings
                </MenuItem>
                <Divider />
                <MenuItem
                  type="button"
                  data-danger
                  onClick={() => {
                    close()
                    logout.mutate()
                  }}
                >
                  Sign out
                </MenuItem>
              </Menu>
            )}
          </UserMenu>
        </>
      )}
    </StyledNav>
  )
}
