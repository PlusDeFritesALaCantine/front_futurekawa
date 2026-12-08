export type Pays = 'brazil' | 'ecuador' | 'colombia'

export type LotStatut = 'compliant' | 'in_alert' | 'expired'

export type Statut = LotStatut | 'ok' | 'indisponible'

export interface Lot {
  id: string
  country: string
  farm: string
  warehouse_id: string
  storage_date: string
  status: LotStatut
}

export interface Mesure {
  id: string
  warehouse_id: string
  batch_id?: string
  temperature: number
  humidity: number
  timestamp: string
}

export interface AlerteLot {
  batch: Lot
  reason: string
}

export interface AlerteMesure {
  measure: Mesure
  reason: string
  severity: 'low' | 'critical'
}

export interface AlertesResponse {
  problematic_batches: AlerteLot[]
  out_of_range_measures: AlerteMesure[]
}

export interface PaysSummary {
  name: string
  status: 'ok' | 'unavailable'
  batch_count: number | null
  alert_count: number | null
  latest_measure: Mesure | null
}

export interface DashboardResponse {
  countries: PaysSummary[]
}

/** Enveloppe de pagination renvoyée par les endpoints bornés de l'API. */
export interface Page<T> {
  items: T[]
  total: number
  limit: number
  offset: number
}

export interface ParametresPays {
  slug: Pays
  name: string
  ideal_temperature: number
  temperature_tolerance: number
  ideal_humidity: number
  humidity_tolerance: number
  shelf_life_days: number
  manager_email: string
  alerts_enabled: boolean
}

export type AlerteType = 'temperature' | 'humidity' | 'expiration'
export type AlerteStatut = 'open' | 'acknowledged' | 'resolved'

/** Alerte persistée, avec son cycle de vie (cf. table `alerts` de l'API pays). */
export interface AlerteJournal {
  id: string
  country: string
  warehouse_id: string
  batch_id: string | null
  measure_id: string | null
  type: AlerteType
  severity: 'low' | 'critical'
  message: string
  triggered_at: string | null
  emailed_at: string | null
  acknowledged_at: string | null
  acknowledged_by: string | null
  resolved_at: string | null
}

export function statutAlerte(a: AlerteJournal): AlerteStatut {
  if (a.resolved_at) return 'resolved'
  return a.acknowledged_at ? 'acknowledged' : 'open'
}
