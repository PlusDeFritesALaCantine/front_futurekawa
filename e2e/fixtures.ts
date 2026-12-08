import type { Page } from '@playwright/test'

const API = 'http://127.0.0.1:8002'

export const LOTS_BRESIL = [
  { id: 'LOT-BR-002', country: 'brazil', farm: 'Fazenda Rio Verde', warehouse_id: 'entrepot-bresil-1', storage_date: '2025-05-01', status: 'expired' },
  { id: 'LOT-BR-001', country: 'brazil', farm: 'Fazenda Santa Clara', warehouse_id: 'entrepot-bresil-1', storage_date: '2025-12-10', status: 'compliant' },
]

export const MESURES_BRESIL = [
  { id: 'M-1', warehouse_id: 'entrepot-bresil-1', temperature: 29.0, humidity: 55.0, timestamp: '2025-12-11T08:00:00Z' },
  { id: 'M-2', warehouse_id: 'entrepot-bresil-1', temperature: 33.5, humidity: 55.0, timestamp: '2025-12-12T08:00:00Z' },
]

export const ALERTES_BRESIL = {
  problematic_batches: [
    { batch: LOTS_BRESIL[0], reason: 'lot périmé (400 jours de stockage)' },
  ],
  out_of_range_measures: [
    { measure: MESURES_BRESIL[1], reason: 'température 33.5°C hors seuil [26.0-32.0°C]' },
  ],
}

export const PARAMETRES_BASE = {
  slug: 'brazil',
  name: 'Brazil',
  ideal_temperature: 29,
  temperature_tolerance: 3,
  ideal_humidity: 55,
  humidity_tolerance: 2,
  shelf_life_days: 365,
  manager_email: 'responsable.bresil@futurekawa.local',
  alerts_enabled: true,
}

export const DASHBOARD_RESPONSE = {
  countries: [
    { name: 'brazil', status: 'ok', batch_count: 2, alert_count: 2, latest_measure: MESURES_BRESIL[1] },
    { name: 'ecuador', status: 'ok', batch_count: 0, alert_count: 0, latest_measure: null },
    { name: 'colombia', status: 'ok', batch_count: 0, alert_count: 0, latest_measure: null },
  ],
}

export async function mockApi(page: Page) {
  await page.route(`${API}/dashboard`, route => route.fulfill({ json: DASHBOARD_RESPONSE }))

  await page.route(`${API}/countries/*/batches`, route => {
    const pays = new URL(route.request().url()).pathname.split('/')[2]
    route.fulfill({ json: pays === 'brazil' ? LOTS_BRESIL : [] })
  })

  await page.route(`${API}/countries/*/measures/latest`, route => {
    const pays = new URL(route.request().url()).pathname.split('/')[2]
    route.fulfill({ json: pays === 'brazil' ? [MESURES_BRESIL[1]] : [] })
  })

  // /mesures renvoie désormais une enveloppe paginée {items, total, limit, offset}
  // au lieu de toute la table.
  await page.route(`${API}/countries/*/measures*`, route => {
    const url = new URL(route.request().url())
    const pays = url.pathname.split('/')[2]
    const items = pays === 'brazil' ? MESURES_BRESIL : []
    route.fulfill({
      json: {
        items,
        total: items.length,
        limit: Number(url.searchParams.get('limit') ?? 30),
        offset: Number(url.searchParams.get('offset') ?? 0),
      },
    })
  })

  // Les seuils viennent de l'API (table `pays`) et non plus d'une copie côté front.
  await page.route(`${API}/countries/*/parameters`, route => {
    const pays = new URL(route.request().url()).pathname.split('/')[2]
    route.fulfill({ json: { ...PARAMETRES_BASE, slug: pays } })
  })

  // Le journal des alertes persistées est un appel distinct de la vue calculée.
  await page.route(`${API}/countries/*/alerts/journal*`, route =>
    route.fulfill({ json: { items: [], total: 0, limit: 20, offset: 0 } })
  )

  await page.route(`${API}/countries/*/alerts`, route => {
    const pays = new URL(route.request().url()).pathname.split('/')[2]
    route.fulfill({ json: pays === 'brazil' ? ALERTES_BRESIL : { problematic_batches: [], out_of_range_measures: [] } })
  })
}
