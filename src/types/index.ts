/** Country id (country.id in the database). */
export type Pays = 1 | 2 | 3

// shortcut: fixed list of country ids/names, load it from GET /countries if countries become editable
export const PAYS: Pays[] = [1, 2, 3]
export const PAYS_NOM: Record<Pays, string> = { 1: 'Brazil', 2: 'Ecuador', 3: 'Colombia' }
/** Short code used for CSS classes and labels. */
export const PAYS_CODE: Record<Pays, string> = { 1: 'br', 2: 'eq', 3: 'co' }

export function toPays(value: unknown): Pays {
  const n = Number(value)
  return (PAYS as number[]).includes(n) ? (n as Pays) : 1
}

/** Status stored by the API ('ok' | 'expired'), plus 'in_alert' derived by the front. */
export type LotStatut = 'ok' | 'in_alert' | 'expired'

export type Statut = LotStatut | 'unavailable'

export interface Warehouse {
  id: number
  address: string | null
  country_id: number | null
}

export interface Farm {
  id: number
  name: string | null
  location: string
  country_id: number | null
}

export interface Sensor {
  id: number
  description: string
  mqtt_topic: string
  warehouse_id: number | null
}

export interface Lot {
  id: number
  storage_date: string
  status: 'ok' | 'expired'
  warehouse_id: number | null
  farm_id: number | null
  warehouse: Warehouse | null
  farm: Farm | null
}

export interface Mesure {
  id: number
  temperature: number
  humidity: number
  timestamp: string
  sensor_id: number | null
  batch_id: number | null
  sensor: Sensor | null
}

export interface AlerteLot {
  batch: Lot
  reason: string
}

export interface AlerteMesure {
  measurement: Mesure
  reason: string
  severity: 'low' | 'critical'
}

export interface AlertesResponse {
  problematic_batches: AlerteLot[]
  out_of_range_measurements: AlerteMesure[]
}

export interface PaysSummary {
  id: Pays
  name: string | null
  status: 'ok' | 'unavailable'
  batch_count: number | null
  alert_count: number | null
  latest_measurement: Mesure | null
}

export interface DashboardResponse {
  countries: PaysSummary[]
}

/** Pagination envelope returned by the bounded API endpoints. */
export interface Page<T> {
  items: T[]
  total: number
  limit: number
  offset: number
}

export interface ParametresPays {
  id: Pays
  name: string
  ideal_temperature: number
  temperature_threshold: number
  ideal_humidity: number
  humidity_threshold: number
  manager_email: string
  alerts_activated: boolean
  last_updated: string | null
}

export type AlerteType = 'temperature' | 'humidity' | 'expiration'
export type AlerteStatut = 'open' | 'ended'

/** Persisted alert (table `alert`). Its country comes from the journal it was loaded from. */
export interface AlerteJournal {
  id: number
  type: AlerteType
  severity: 'low' | 'critical'
  message: string
  start_date: string | null
  end_date: string | null
  email_sent_date: string | null
  ended_by: string | null
  measurement_id: number | null
  measurement: Mesure | null
}

export function statutAlerte(a: AlerteJournal): AlerteStatut {
  return a.end_date ? 'ended' : 'open'
}
