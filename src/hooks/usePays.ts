import { useEffect, useState } from 'react'
import api from '../api/client'

/** Country as listed by the backend (GET /countries); name is null if its API is unreachable. */
export interface PaysInfo { id: number; name: string | null }

let promesse: Promise<PaysInfo[]> | null = null

/** Loaded once per page load; retried on the next call if it failed. */
export function chargerPays(): Promise<PaysInfo[]> {
  promesse ??= api.get<PaysInfo[]>('/countries')
    .then(r => r.data.map(({ id, name }) => ({ id, name })))
    .catch(err => { promesse = null; throw err })
  return promesse
}

export function libellePays(liste: PaysInfo[], id: number): string {
  return liste.find(p => p.id === id)?.name ?? `Pays #${id}`
}

/** CSS colour class, assigned by position in the list (no link to a specific country). */
export function couleurPays(liste: PaysInfo[], id: number): string {
  const i = liste.findIndex(p => p.id === id)
  return ['br', 'eq', 'co'][Math.max(i, 0) % 3]
}

export function usePays() {
  const [liste, setListe] = useState<PaysInfo[]>([])
  useEffect(() => {
    let vivant = true
    chargerPays().then(l => { if (vivant) setListe(l) }).catch(() => {})
    return () => { vivant = false }
  }, [])
  return { liste, ids: liste.map(p => p.id), nom: (id: number) => libellePays(liste, id) }
}
