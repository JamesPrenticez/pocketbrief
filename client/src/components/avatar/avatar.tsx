import styled from 'styled-components'

const Svg = styled.svg`
  width: var(--height-control);
  height: var(--height-control);
  flex-shrink: 0;
  border-radius: 50%;
  color: var(--color-text);
`

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 3.5,
  strokeLinecap: 'round',
} as const

const EYES = [
  <g key="dots" fill="currentColor">
    <circle cx="22" cy="26" r="4" />
    <circle cx="42" cy="26" r="4" />
  </g>,
  <g key="cyclops">
    <circle cx="32" cy="26" r="9" fill="#fff" />
    <circle cx="32" cy="26" r="4" fill="currentColor" />
  </g>,
  <path key="happy" d="M16 29q6-9 12 0M36 29q6-9 12 0" {...stroke} />,
]

const MOUTHS = [
  <path key="smile" d="M20 42q12 12 24 0" {...stroke} />,
  <ellipse key="open" cx="32" cy="46" rx="8" ry="6" fill="currentColor" />,
  <path key="flat" d="M22 46h20" {...stroke} />,
]

// FNV-1a: same seed, same avatar. Nearby seeds ("Sam1", "Sam2") still land far apart.
const hash = (s: string) => {
  let h = 0x811c9dc5
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193)
  return h >>> 0
}

export const Avatar = ({ seed }: { seed: string }) => {
  // Mixed-radix split of the hash, so hue / eyes / mouth don't correlate.
  const h = hash(seed)
  const hue = h % 360
  const eyes = Math.floor(h / 360) % EYES.length
  const mouth = Math.floor(h / 360 / EYES.length) % MOUTHS.length

  return (
    <Svg viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" fill={`hsl(${hue} 70% 78%)`} />
      {EYES[eyes]}
      {MOUTHS[mouth]}
    </Svg>
  )
}
