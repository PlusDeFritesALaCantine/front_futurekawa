import { useEffect, useState, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import dayjs, { type Dayjs } from 'dayjs'
import { DatePicker } from '@mui/x-date-pickers/DatePicker'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import 'dayjs/locale/fr'
import api, { normaliserPage } from '../api/client'
import MesureChart from '../components/MesureChart'
import type { Lot, Mesure, Page } from '../types'
import { usePays } from '../hooks/usePays'
import { getSeuil, useSeuils } from '../config/seuils'
const PAGE_SIZE = 30

// Fenêtre maximale tracée sur les courbes. L'API plafonne de toute façon à 1000 ;
// au-delà de quelques centaines de points, un graphique n'apprend plus rien et le
// navigateur rame. Le tableau, lui, reste paginé page par page.
const POINTS_COURBE_MAX = 500

export default function Mesures() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { ids, nom } = usePays()
  // Sans choix explicite, le premier pays de la liste (0 tant qu'elle n'est pas chargée).
  const pays = Number(searchParams.get('pays')) || ids[0] || 0
  const lotFilter = searchParams.get('lot') || ''
  const page = parseInt(searchParams.get('page') || '1', 10)

  useSeuils(pays || undefined)

  const [lots, setLots] = useState<Lot[]>([])
  const [pageMesures, setPageMesures] = useState<Page<Mesure>>({
    items: [], total: 0, limit: PAGE_SIZE, offset: 0,
  })
  const [serie, setSerie] = useState<Mesure[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dateDebut, setDateDebut] = useState<Dayjs | null>(null)
  const [dateFin, setDateFin] = useState<Dayjs | null>(null)

  useEffect(() => {
    setDateDebut(null)
    setDateFin(null)
  }, [pays])

  useEffect(() => {
    if (!pays) return
    let vivant = true
    api.get<Lot[]>(`/countries/${pays}/batches`)
      .then(r => { if (vivant) setLots(r.data) })
      .catch(() => { /* l'erreur est déjà signalée par le chargement des mesures */ })
    return () => { vivant = false }
  }, [pays])

  // Les filtres sont désormais appliqués en SQL par l'API : le navigateur ne
  // reçoit plus que ce qu'il affiche, au lieu de tout l'historique du pays.
  const filtres = useMemo(() => {
    const lot = lots.find(l => String(l.id) === lotFilter)
    const params: Record<string, string> = {}

    if (lot && lot.warehouse_id != null) {
      // Un lot n'a de sens que dans son entrepôt et après sa mise en stock ;
      // les relevés MQTT ne portent pas de batch_id, filtrer dessus ne montrerait rien.
      params.warehouse_id = String(lot.warehouse_id)
      const debutLot = dayjs(lot.storage_date)
      const debut = dateDebut && dateDebut.isAfter(debutLot) ? dateDebut : debutLot
      params.start = debut.startOf('day').toISOString()
    } else if (dateDebut) {
      params.start = dateDebut.startOf('day').toISOString()
    }

    if (dateFin) params.end = dateFin.endOf('day').toISOString()
    return params
  }, [lots, lotFilter, dateDebut, dateFin])

  useEffect(() => {
    if (!pays) return
    setLoading(true)
    setError(null)
    let vivant = true

    Promise.all([
      api.get<Page<Mesure>>(`/countries/${pays}/measurements`, {
        params: { ...filtres, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE },
      }),
      api.get<Page<Mesure>>(`/countries/${pays}/measurements`, {
        params: { ...filtres, limit: POINTS_COURBE_MAX, offset: 0 },
      }),
    ])
      .then(([tableau, courbe]) => {
        if (!vivant) return
        setPageMesures(normaliserPage<Mesure>(tableau.data, PAGE_SIZE, (page - 1) * PAGE_SIZE))
        // L'API renvoie du plus récent au plus ancien ; les courbes se lisent
        // dans l'autre sens.
        setSerie([...normaliserPage<Mesure>(courbe.data, POINTS_COURBE_MAX, 0).items].reverse())
      })
      .catch(() => { if (vivant) setError(`API ${nom(pays)} indisponible`) })
      .finally(() => { if (vivant) setLoading(false) })

    return () => { vivant = false }
  }, [pays, page, filtres])

  const totalPages = Math.max(1, Math.ceil(pageMesures.total / PAGE_SIZE))
  const seuilTemp = getSeuil(pays, 'temperature')
  const seuilHum = getSeuil(pays, 'humidity')
  const paysLabel = nom(pays)

  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams)
    if (value) {
      next.set(key, value)
    } else {
      next.delete(key)
    }
    if (key === 'pays') next.delete('lot')
    next.delete('page')
    setSearchParams(next)
  }

  function goToPage(p: number) {
    const next = new URLSearchParams(searchParams)
    next.set('pays', String(pays))
    if (lotFilter) next.set('lot', lotFilter)
    next.set('page', String(p))
    setSearchParams(next)
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="fr">
      <div>
        <div className="page-head">
          <div>
            <h1 className="page-title">Mesures</h1>
            <p className="page-sub">Historique des relevés de température et humidité</p>
          </div>
        </div>

        <div className="filter-row" style={{ flexWrap: 'wrap' }}>
          <span className="filter-label">Pays</span>
          <select value={pays} onChange={e => updateParam('pays', e.target.value)}>
            {ids.map(p => <option key={p} value={p}>{nom(p)}</option>)}
          </select>

          <span className="filter-label" style={{ marginLeft: 12 }}>Lot</span>
          <select value={lotFilter} onChange={e => updateParam('lot', e.target.value)}>
            <option value="">Tous les lots</option>
            {lots.map(l => (
              <option key={l.id} value={l.id}>#{l.id} — {l.farm?.name ?? '—'}</option>
            ))}
          </select>

          <DatePicker
            label="Date début"
            value={dateDebut}
            onChange={v => { setDateDebut(v); setSearchParams({ ...Object.fromEntries(searchParams), page: '1' }) }}
            maxDate={dateFin ?? undefined}
            slotProps={{
              textField: {
                size: 'small',
                style: { width: 160 },
                slotProps: {
                  input: { style: { fontSize: 13 } },
                  inputLabel: { style: { fontSize: 13 } },
                },
              },
            }}
          />

          <DatePicker
            label="Date fin"
            value={dateFin}
            onChange={v => { setDateFin(v); setSearchParams({ ...Object.fromEntries(searchParams), page: '1' }) }}
            minDate={dateDebut ?? undefined}
            maxDate={dayjs()}
            slotProps={{
              textField: {
                size: 'small',
                style: { width: 160 },
                slotProps: {
                  input: { style: { fontSize: 13 } },
                  inputLabel: { style: { fontSize: 13 } },
                },
              },
            }}
          />

          {(dateDebut || dateFin) && (
            <button
              className="btn-ghost"
              onClick={() => { setDateDebut(null); setDateFin(null); setSearchParams({ ...Object.fromEntries(searchParams), page: '1' }) }}
              style={{ marginLeft: 4 }}
            >
              Effacer dates
            </button>
          )}

          {!loading && !error && (
            <span className="count-pill">
              {pageMesures.total} mesure{pageMesures.total > 1 ? 's' : ''}
              {pageMesures.total > POINTS_COURBE_MAX && (
                <> · courbes limitées aux {POINTS_COURBE_MAX} plus récentes</>
              )}
            </span>
          )}
        </div>

        {error && <div className="error-banner">{error}</div>}

        {loading ? (
          <div className="loading"><span className="spinner" />Chargement…</div>
        ) : pageMesures.total === 0 ? (
          <div className="empty">Aucune mesure disponible pour cette période.</div>
        ) : (
          <>
            <div className="chart-grid">
              <div className="chart-card">
                <div className="chart-title">Température (°C) — <b>seuils {paysLabel} : {seuilTemp.min}–{seuilTemp.max}°C / idéal {seuilTemp.ideal}°C</b></div>
                <div className="chart-canvas-wrap">
                  <MesureChart mesures={serie} type="temperature" pays={pays} />
                </div>
                <div className="chart-legend">
                  <div className="leg-item"><span className="leg-swatch" style={{ background: 'var(--blue)' }} />Température</div>
                  <div className="leg-item"><span className="leg-swatch" style={{ background: 'var(--red)', opacity: .7 }} />Max</div>
                  <div className="leg-item"><span className="leg-swatch" style={{ background: 'var(--green)', opacity: .7 }} />Idéal</div>
                  <div className="leg-item"><span className="leg-swatch" style={{ background: 'var(--red)', opacity: .7 }} />Min</div>
                </div>
              </div>
              <div className="chart-card">
                <div className="chart-title">Humidité (%) — <b>seuils {paysLabel} : {seuilHum.min}–{seuilHum.max}% / idéal {seuilHum.ideal}%</b></div>
                <div className="chart-canvas-wrap">
                  <MesureChart mesures={serie} type="humidity" pays={pays} />
                </div>
                <div className="chart-legend">
                  <div className="leg-item"><span className="leg-swatch" style={{ background: 'var(--gold)' }} />Humidité</div>
                  <div className="leg-item"><span className="leg-swatch" style={{ background: 'var(--red)', opacity: .7 }} />Max</div>
                  <div className="leg-item"><span className="leg-swatch" style={{ background: 'var(--green)', opacity: .7 }} />Idéal</div>
                  <div className="leg-item"><span className="leg-swatch" style={{ background: 'var(--red)', opacity: .7 }} />Min</div>
                </div>
              </div>
            </div>

            <div className="table-wrap" style={{ marginTop: 24 }}>
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Température</th>
                    <th>Humidité</th>
                    <th>Lot</th>
                    <th>Entrepôt</th>
                  </tr>
                </thead>
                <tbody>
                  {pageMesures.items.map(m => {
                    const horsSeuilT = m.temperature < seuilTemp.min || m.temperature > seuilTemp.max
                    const horsSeuilH = m.humidity < seuilHum.min || m.humidity > seuilHum.max
                    return (
                      <tr key={m.id}>
                        <td className="cell-mono">
                          {new Date(m.timestamp).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                        </td>
                        <td className={horsSeuilT ? 'cell-alert' : ''}>
                          {m.temperature.toFixed(1)}°C
                        </td>
                        <td className={horsSeuilH ? 'cell-alert' : ''}>
                          {m.humidity.toFixed(1)}%
                        </td>
                        <td className="cell-mono">{m.batch_id != null ? `#${m.batch_id}` : '—'}</td>
                        <td className="cell-muted">{m.sensor?.warehouse_id != null ? `#${m.sensor.warehouse_id}` : '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="pagination">
                <button
                  className="btn-ghost"
                  disabled={page <= 1}
                  onClick={() => goToPage(page - 1)}
                >
                  ← Précédent
                </button>
                <span className="pagination-info">
                  Page {page} / {totalPages}
                </span>
                <button
                  className="btn-ghost"
                  disabled={page >= totalPages}
                  onClick={() => goToPage(page + 1)}
                >
                  Suivant →
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </LocalizationProvider>
  )
}
