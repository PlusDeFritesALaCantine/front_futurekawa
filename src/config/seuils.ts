import { useEffect, useState } from 'react'
import api from '../api/client'
import type { Pays, ParametresPays } from '../types'
import { chargerPays } from '../hooks/usePays'

export type MesureType = 'temperature' | 'humidity'

interface Seuil { ideal: number; tolerance: number }

/**
 * Repli utilisé tant que l'API n'a pas répondu (premier rendu, siège
 * injoignable). Ce n'est plus la source de vérité : celle-ci est la table
 * `country` de l'API pays, modifiable depuis la page Paramètres et lue ici via
 * GET /countries/{id}/parameters. Avant, ces valeurs étaient dupliquées dans
 * trois fichiers qui se contredisaient.
 */
const DEFAUT: Record<MesureType, Seuil> = {
  temperature: { ideal: 28, tolerance: 3 },
  humidity: { ideal: 60, tolerance: 2 },
}

const cache: Partial<Record<Pays, Record<MesureType, Seuil>>> = {}

export function appliquerParametres(p: ParametresPays): void {
  cache[p.id] = {
    temperature: { ideal: p.ideal_temperature, tolerance: p.temperature_threshold },
    humidity: { ideal: p.ideal_humidity, tolerance: p.humidity_threshold },
  }
}

export function getSeuil(pays: Pays, type: MesureType) {
  const { ideal, tolerance } = cache[pays]?.[type] ?? DEFAUT[type]
  return { ideal, min: ideal - tolerance, max: ideal + tolerance }
}

export async function chargerSeuils(pays: Pays): Promise<void> {
  const { data } = await api.get<ParametresPays>(`/countries/${pays}/parameters`)
  appliquerParametres(data)
}

/**
 * Hydrate le cache des seuils et re-rend le composant une fois l'API répondue.
 * Sans pays, charge tous les pays (page Dashboard).
 */
export function useSeuils(pays?: Pays): void {
  const [, setVersion] = useState(0)

  useEffect(() => {
    let vivant = true
    const cibles = pays ? Promise.resolve([pays]) : chargerPays().then(l => l.map(p => p.id))
    cibles.then(ids => Promise.allSettled(ids.map(chargerSeuils))).catch(() => {}).then(() => {
      if (vivant) setVersion(v => v + 1)
    })
    return () => { vivant = false }
  }, [pays])
}
