import { describe, it, expect } from 'vitest'
import type { Lot, Mesure } from '../types'

function lot(id: number, country: number, farm: string, storage_date: string, status: Lot['status']): Lot {
  return {
    id, code: `LOT-${id}`, storage_date, status, warehouse_id: country, farm_id: id,
    warehouse: { id: country, address: null, country_id: country },
    farm: { id, name: farm, location: '', country_id: country },
  }
}

const LOTS: Lot[] = [
  lot(3, 1, 'Exploit C', '2025-06-01', 'expired'),
  lot(1, 1, 'Exploit A', '2025-01-01', 'expired'),
  lot(2, 2, 'Exploit B', '2025-03-15', 'ok'),
]

describe('Tri FIFO lots', () => {
  it('trie les lots par storage_date ASC', () => {
    const tries = [...LOTS].sort((a, b) => new Date(a.storage_date).getTime() - new Date(b.storage_date).getTime())
    expect(tries.map(l => l.id)).toEqual([1, 2, 3])
  })

  it('le premier élément est le plus ancien', () => {
    const tries = [...LOTS].sort((a, b) => new Date(a.storage_date).getTime() - new Date(b.storage_date).getTime())
    expect(tries[0].storage_date < tries[1].storage_date).toBe(true)
  })
})

describe('Filtrage par date', () => {
  const dateDebut = new Date('2025-03-01').getTime()
  const dateFin = new Date('2025-06-30').getTime()

  it('filtre les lots par date de stockage', () => {
    const result = LOTS.filter(l => new Date(l.storage_date).getTime() >= dateDebut)
      .filter(l => new Date(l.storage_date).getTime() <= dateFin)
    expect(result.map(l => l.id)).toEqual([3, 2])
  })

  it('retourne tout si pas de filtre', () => {
    const result = LOTS.filter(() => true)
    expect(result).toHaveLength(3)
  })
})

describe('Filtrage par pays', () => {
  it('filtre les lots par pays', () => {
    const result = LOTS.filter(l => l.warehouse?.country_id === 1)
    expect(result.map(l => l.id)).toEqual([3, 1])
  })

  it('retourne vide si le pays ne correspond pas', () => {
    const result = LOTS.filter(l => l.warehouse?.country_id === 3)
    expect(result).toHaveLength(0)
  })
})

describe('anciennete', () => {
  function anciennete(dateStr: string): string {
    const j = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000)
    if (j < 30) return `${j} j`
    if (j < 365) return `${Math.floor(j / 30)} mois`
    return `${Math.floor(j / 365)} an${j >= 730 ? 's' : ''}`
  }

  it('affiche en jours si < 30 jours', () => {
    const recent = new Date(Date.now() - 5 * 86400000).toISOString()
    expect(anciennete(recent)).toBe('5 j')
  })

  it('affiche en mois si < 365 jours', () => {
    const mois = new Date(Date.now() - 90 * 86400000).toISOString()
    expect(anciennete(mois)).toBe('3 mois')
  })

  it('affiche en an(s) si >= 365 jours', () => {
    const an = new Date(Date.now() - 400 * 86400000).toISOString()
    expect(anciennete(an)).toBe('1 an')
  })

  it('affiche "ans" pluriel si >= 730 jours', () => {
    const ans = new Date(Date.now() - 800 * 86400000).toISOString()
    expect(anciennete(ans)).toBe('2 ans')
  })
})

describe('formatDerniereMesure', () => {
  function formatDerniereMesure(m: Mesure | undefined): string {
    if (!m) return '—'
    const date = new Date(m.timestamp).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
    return `${m.temperature.toFixed(0)}°C · ${m.humidity.toFixed(0)}% — ${date}`
  }

  it('retourne — si undefined', () => {
    expect(formatDerniereMesure(undefined)).toBe('—')
  })

  it('formate correctement une mesure', () => {
    const m: Mesure = { id: 1, sensor_id: 1, batch_id: null, sensor: null, temperature: 29.5, humidity: 55.2, timestamp: '2025-12-11T08:00:00Z' }
    const result = formatDerniereMesure(m)
    expect(result).toContain('30°C')
    expect(result).toContain('55%')
  })
})
