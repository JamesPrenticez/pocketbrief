import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Every } from './dates'

// What the server sends back. Dates are strings: `at` is a full ISO instant, `start` and `due` are "yyyy-mm-dd".
export interface Expense { id: number; name: string; category: string; amount: number; at: string }
export interface Cost { id: number; name: string; category: string; amount: number; every: Every; start: string; paidMonth: string | null }
export interface Goal { id: number; name: string; target: number; saved: number; monthly: number; due: string | null }
export interface Budget { id: number; category: string; limit: number }

// URL path -> row type. Adding a table means adding a line here and a MapCrud on the server.
export interface Rows { expenses: Expense; costs: Cost; goals: Goal; budgets: Budget }

// No id = create, an id = replace that row.
export type Draft = { id?: number; [field: string]: unknown }

// The session is an HttpOnly cookie that fetch sends by itself, so there is no token to attach here.
export const call = async <T = void>(method: string, path: string, body?: unknown): Promise<T> => {
  const res = await fetch(`/api/${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    // Validation problems: { errors: { Amount: ['...'] } }
    const e = await res.json().catch(() => null)
    throw new Error(e?.errors ? Object.values<string[]>(e.errors).flat().join(' ') : 'Something went wrong.')
  }
  return (res.status === 204 ? undefined : await res.json()) as T
}

export const useList = <P extends keyof Rows>(path: P) =>
  useQuery({ queryKey: [path], queryFn: () => call<Rows[P][]>('GET', path) })

export const useSave = (path: keyof Rows) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (row: Draft) => (row.id ? call('PUT', `${path}/${row.id}`, row) : call('POST', path, row)),
    onSuccess: () => qc.invalidateQueries({ queryKey: [path] }),
  })
}

export const useRemove = (path: keyof Rows) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => call('DELETE', `${path}/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: [path] }),
  })
}
