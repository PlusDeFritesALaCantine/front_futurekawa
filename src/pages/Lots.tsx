import { useEffect, useState, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import dayjs, { type Dayjs } from 'dayjs'
import { DatePicker } from '@mui/x-date-pickers/DatePicker'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import 'dayjs/locale/fr'
import api from '../api/client'
import StatutBadge from '../components/StatutBadge'
import type { Lot, Mesure } from '../types'
import { usePays } from '../hooks/usePays'
const PAGE_SIZE = 20

export default function Lots() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { ids, nom } = usePays()
  const pays = searchParams.get('pays') || ''
  const page = parseInt(searchParams.get('page') || '1', 10)
  const [lots, setLots] = useState<Lot[]>([])
  const [dernieresMesures, setDernieresMesures] = useState<Map<number, Mesure>>(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dateDebut, setDateDebut] = useState<Dayjs | null>(null)
  const [dateFin, setDateFin] = useState<Dayjs | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    setLoading(true)
    setError(null)
    setDateDebut(null)
    setDateFin(null)
    const paysList = pays ? [pays] : ids.map(String)
    if (paysList.length === 0) return
    Promise.all(
      paysList.map(p => Promise.all([
        api.get<Lot[]>(`/countries/${p}/batches`),
        // Un relevé par capteur suffit ici : la colonne « dernière mesure »
        // n'a pas besoin de l'historique complet du pays.
        api.get<Mesure[]>(`/countries/${p}/measurements/latest`),
      ]))
    )
      .then(results => {
        const allLots: Lot[] = []
        // Dernier relevé par entrepôt (un lot est dans un entrepôt, le capteur aussi).
        const dernieres = new Map<number, Mesure>()
        for (const [lotsRes, mesuresRes] of results) {
          allLots.push(...lotsRes.data)
          for (const m of mesuresRes.data) {
            const key = m.sensor?.warehouse_id
            if (key == null) continue
            const cur = dernieres.get(key)
            if (!cur || new Date(m.timestamp) > new Date(cur.timestamp)) {
              dernieres.set(key, m)
            }
          }
        }
        allLots.sort((a, b) => new Date(a.storage_date).getTime() - new Date(b.storage_date).getTime())
        setLots(allLots)
        setDernieresMesures(dernieres)
      })
      .catch(() => setError('API indisponible'))
      .finally(() => setLoading(false))
  }, [pays, ids.join()])

  const lotsFiltres = useMemo(() => {
    let result = lots
    if (dateDebut) {
      const debut = dateDebut.startOf('day').toDate().getTime()
      result = result.filter(l => new Date(l.storage_date).getTime() >= debut)
    }
    if (dateFin) {
      const fin = dateFin.endOf('day').toDate().getTime()
      result = result.filter(l => new Date(l.storage_date).getTime() <= fin)
    }
    return result
  }, [lots, dateDebut, dateFin])

  const totalPages = Math.ceil(lotsFiltres.length / PAGE_SIZE)
  const lotsPage = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return lotsFiltres.slice(start, start + PAGE_SIZE)
  }, [lotsFiltres, page])

  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams)
    if (value) {
      next.set(key, value)
    } else {
      next.delete(key)
    }
    next.delete('page')
    setSearchParams(next)
  }

  function goToPage(p: number) {
    const next = new URLSearchParams(searchParams)
    if (pays) next.set('pays', pays)
    next.set('page', String(p))
    setSearchParams(next)
  }

  const lotsSansFiltreDate = useMemo(() => lots, [lots])

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="fr">
      <div>
        <div className="page-head">
          <div>
            <h1 className="page-title">Lots de café</h1>
            <p className="page-sub">Triés par date de stockage (FIFO — plus anciens en premier)</p>
          </div>
        </div>

        <div className="filter-row" style={{ flexWrap: 'wrap' }}>
          <span className="filter-label">Pays</span>
          <select value={pays} onChange={e => updateParam('pays', e.target.value)}>
            <option value="">Tous</option>
            {ids.map(p => <option key={p} value={p}>{nom(p)}</option>)}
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
              onClick={() => { setDateDebut(null); setDateFin(null); setSearchParams(pays ? { pays } : {}) }}
              style={{ marginLeft: 4 }}
            >
              Effacer dates
            </button>
          )}

          {!loading && !error && (
            <span className="count-pill">
              {lotsFiltres.length} lot{lotsFiltres.length > 1 ? 's' : ''}
              {(dateDebut || dateFin) && lotsFiltres.length !== lotsSansFiltreDate.length && (
                <> / {lotsSansFiltreDate.length} au total</>
              )}
            </span>
          )}
        </div>

        {error && <div className="error-banner">{error}</div>}

        {loading ? (
          <div className="loading"><span className="spinner" />Chargement…</div>
        ) : lotsFiltres.length === 0 ? (
          <div className="empty">Aucun lot disponible.</div>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Exploitation</th>
                    <th>Entrepôt</th>
                    <th>Date stockage</th>
                    <th>Ancienneté</th>
                    <th>Dernière mesure</th>
                    <th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {lotsPage.map(lot => (
                    <tr
                      key={lot.id}
                      className={`row-${lot.status} clickable`}
                      onClick={() => navigate(`/lots/${lot.warehouse?.country_id ?? 1}/${lot.id}`)}
                    >
                      <td className="lot-id">{lot.code}</td>
                      <td>{lot.farm?.name ?? '—'}</td>
                      <td className="cell-muted">{lot.warehouse?.address ?? (lot.warehouse_id != null ? `#${lot.warehouse_id}` : '—')}</td>
                      <td className="mono">{new Date(lot.storage_date).toLocaleDateString('fr-FR')}</td>
                      <td className="cell-muted">{anciennete(lot.storage_date)}</td>
                      <td className="cell-mono">
                        {formatDerniereMesure(lot.warehouse_id != null ? dernieresMesures.get(lot.warehouse_id) : undefined)}
                      </td>
                      <td><StatutBadge statut={lot.status} /></td>
                    </tr>
                  ))}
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

function anciennete(dateStr: string): string {
  const j = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000)
  if (j < 30) return `${j} j`
  if (j < 365) return `${Math.floor(j / 30)} mois`
  return `${Math.floor(j / 365)} an${j >= 730 ? 's' : ''}`
}

function formatDerniereMesure(m: Mesure | undefined): string {
  if (!m) return '—'
  const date = new Date(m.timestamp).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
  return `${m.temperature.toFixed(0)}°C · ${m.humidity.toFixed(0)}% — ${date}`
}
