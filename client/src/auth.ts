import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { call } from './api'

// Login sets an HttpOnly cookie, so the client never handles a token: fetch sends the cookie by itself
// (same origin, thanks to the Vite proxy). That is also why none of this code can leak a session to XSS.

const failure = async (res: Response) => {
  if (res.status === 429) return 'Too many attempts. Try again in a minute.'
  const body = await res.json().catch(() => null)
  // Registration problems: { errors: { PasswordTooShort: ['...'], DuplicateUserName: ['...'] } }
  if (body?.errors) return Object.values<string[]>(body.errors).flat().join(' ')
  // Login problems: { detail: 'Failed' | 'LockedOut' | 'NotAllowed' }
  if (body?.detail === 'LockedOut')
    return 'Too many failed attempts. This account is locked for 5 minutes.'
  if (res.status === 401) return 'Wrong email or password.'
  return 'Something went wrong.'
}

const post = async (path: string, body?: unknown) => {
  const res = await fetch(`/api/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(await failure(res))
}

// undefined = still asking the server, null = logged out. onboarded = they've finished (or skipped) the setup tutorial.
export const useMe = () =>
  useQuery({
    queryKey: ['me'],
    queryFn: async (): Promise<{ email: string; onboarded: boolean } | null> => {
      const res = await fetch('/api/me')
      return res.ok ? res.json() : null
    },
    staleTime: Infinity,
    retry: false,
  })

export const useLogin = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      create,
      remember,
      ...credentials
    }: {
      email: string
      password: string
      create: boolean
      remember: boolean
    }) => {
      if (create) await post('register', credentials)
      // Remember me = persistent cookie (survives closing the browser). Otherwise a session cookie that dies with it.
      await post(
        `login?${remember ? 'useCookies' : 'useSessionCookies'}=true`,
        credentials,
      )
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
  })
}

export const useLogout = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => post('logout'),
    onSuccess: () => {
      // Drop every cached expense/cost/goal, or the next person to sign in on this tab would briefly see them.
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' })
      qc.setQueryData(['me'], null)
    },
  })
}

export const useFinishSetup = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => call('POST', 'setup/complete'),
    onSuccess: () =>
      qc.setQueryData(['me'], (me: { email: string; onboarded: boolean } | null) => me && { ...me, onboarded: true }),
  })
}
