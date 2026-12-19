import styled from 'styled-components'

const COLUMNS = [
  {
    title: 'Product',
    links: [
      ['Hub', '/hub'],
      ['Goals', '/goals'],
      ['Costs', '/costs'],
      ['Setup', '/setup'],
    ],
  },
  {
    title: 'Support',
    links: [
      ['Help centre', '/help'],
      ['Security', '/security'],
      ['Contact', '/contact'],
    ],
  },
  {
    title: 'Legal',
    links: [
      ['Privacy', '/privacy'],
      ['Terms', '/terms'],
    ],
  },
]

// Decorative "year at a glance" skyline, one bar per month (heights are fake, in rem / 10)
const MONTHS = [
  ['J', 38],
  ['F', 52],
  ['M', 45],
  ['A', 70],
  ['M', 58],
  ['J', 64],
  ['J', 48],
  ['A', 80],
  ['S', 61],
  ['O', 74],
  ['N', 55],
  ['D', 90],
] as const

const StyledFooter = styled.footer`
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xxl);
  padding: var(--spacing-xxxl) var(--spacing-md) 0;
  overflow: hidden; /* crops the giant wordmark at the bottom edge */
  background-color: var(--color-primary);
  color: var(--color-on-primary);

  @media (min-width: 768px) {
    padding-inline: var(--spacing-xxl);
  }
`

const Top = styled.div`
  display: grid;
  gap: var(--spacing-xxl);

  @media (min-width: 768px) {
    grid-template-columns: 1.2fr 2fr;
  }
`

const Tagline = styled.h2`
  max-width: 14ch;
  color: var(--color-accent);
  font: var(--font-display-xxxl);
  line-height: 1.05;
`

const Blurb = styled.p`
  max-width: 36ch;
  margin-top: var(--spacing-md);
  color: var(--color-primary-accent);
  font-size: var(--font-size-base);
  line-height: 1.5;
`

const Columns = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
  gap: var(--spacing-md);

  @media (min-width: 768px) {
    gap: var(--spacing-xl);
  }
`

const ColumnTitle = styled.h3`
  margin-bottom: var(--spacing-md);
  color: var(--color-accent);
  font: var(--font-display-xs);
  letter-spacing: 0.08em;
  text-transform: uppercase;
`

const LinkList = styled.ul`
  display: flex;
  flex-direction: column;
  list-style: none;

  @media (min-width: 768px) {
    gap: var(--spacing-sm);
  }
`

const FooterLink = styled.a`
  color: var(--color-on-primary);
  font-size: var(--font-size-base);
  text-decoration: none;

  /* thumb-sized tap target; the list has no gap on mobile so rows touch */
  @media (max-width: 767px) {
    display: flex;
    align-items: center;
    min-height: var(--height-control);
  }

  &:hover {
    color: var(--color-accent);
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 2px solid var(--color-focus-on-dark);
    outline-offset: 2px;
  }
`

const Chart = styled.div`
  display: flex;
  align-items: flex-end;
  gap: var(--spacing-sm);
`

const BarColumn = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: var(--spacing-xs);
  color: var(--color-secondary-accent);
  font: var(--font-display-xxs);
  text-align: center;
`

const Bar = styled.div<{ $current: boolean }>`
  border-radius: var(--border-radius-sm) var(--border-radius-sm) 0 0;
  background: ${({ $current }) => ($current ? 'var(--color-accent)' : 'var(--color-secondary)')};
  transition: background 0.15s linear;

  ${BarColumn}:hover & {
    background: var(--color-accent-hover);
  }
`

const LegalRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--spacing-xs) var(--spacing-md);
  padding-top: var(--spacing-md);
  border-top: var(--border-thickness) solid var(--color-secondary);
  color: var(--color-secondary-accent);
  font-size: var(--font-size-xxs);
`

// Cropped by the footer's overflow, tone-on-tone so it reads as texture rather than content
const Wordmark = styled.div`
  color: var(--color-secondary);
  font-family: var(--font-display);
  font-weight: var(--font-weight-bold);
  font-size: clamp(5rem, 15vw, 32rem);
  line-height: 0.8;
  letter-spacing: -0.02em;
  white-space: nowrap;
  user-select: none;
`

export const Footer = () => {
  const now = new Date()

  return (
    <StyledFooter>
      <Top>
        <div>
          <Tagline>Know where it all went.</Tagline>
          <Blurb>
            Day, week, month or year, Pocketbrief keeps your money in view so there are no surprises
            at the end of it.
          </Blurb>
        </div>

        <Columns>
          {COLUMNS.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <ColumnTitle>{title}</ColumnTitle>
              <LinkList>
                {links.map(([label, href]) => (
                  <li key={href}>
                    <FooterLink href={href}>{label}</FooterLink>
                  </li>
                ))}
              </LinkList>
            </nav>
          ))}
        </Columns>
      </Top>

      <Chart aria-hidden="true">
        {MONTHS.map(([label, h], i) => (
          <BarColumn key={i}>
            <Bar $current={i === now.getMonth()} style={{ height: `${h / 10}rem` }} />
            {label}
          </BarColumn>
        ))}
      </Chart>

      <LegalRow>
        <span>© {now.getFullYear()} Pocketbrief</span>
        <span>For tracking only, not financial advice.</span>
      </LegalRow>

      <Wordmark aria-hidden="true">Pocketbrief</Wordmark>
    </StyledFooter>
  )
}
