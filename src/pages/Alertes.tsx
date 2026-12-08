import { useEffect, useState, useMemo } from 'react'
import api from '../api/client'
import StatutBadge from '../components/StatutBadge'
import JournalAlertes from '../components/JournalAlertes'
import type { AlerteLot, AlerteMesure, AlertesResponse, Pays } from '../types'
import { usePays } from '../hooks/usePays'

interface AlerteLotPays extends AlerteLot { pays: Pays }
interface AlerteMesurePays extends AlerteMesure { pays: Pays }

export default function Alertes() {
  const { ids, nom } = usePays()
  const [filtrePays, setFiltrePays] = useState<string>('tous')
  const [lots, setLots] = useState<AlerteLotPays[]>([])
  const [mesures, setMesures] = useState<AlerteMesurePays[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (ids.length === 0) return
    setLoading(true)
    setError(null)
    Promise.all(
      ids.map(p =>
        api.get<AlertesResponse>(`/countries/${p}/alerts`)
          .then(r => ({
            pays: p,
            data: r.data,
          }))
      )
    )
      .then(results => {
        const allLots: AlerteLotPays[] = []
        const allMesures: AlerteMesurePays[] = []
        for (const { pays: p, data } of results) {
          for (const l of data.problematic_batches) {
            allLots.push({ ...l, pays: p })
          }
          for (const m of data.out_of_range_measurements) {
            allMesures.push({ ...m, pays: p })
          }
        }
        setLots(allLots)
        setMesures(allMesures)
      })
      .catch(() => setError('Impossible de charger les alertes.'))
      .finally(() => setLoading(false))
  }, [ids.join()])

  const lotsFiltres = useMemo(() => {
    if (filtrePays === 'tous') return lots
    return lots.filter(l => String(l.pays) === filtrePays)
  }, [lots, filtrePays])

  const mesuresFiltrees = useMemo(() => {
    if (filtrePays === 'tous') return mesures
    return mesures.filter(m => String(m.pays) === filtrePays)
  }, [mesures, filtrePays])

  const total = lotsFiltres.length + mesuresFiltrees.length

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">
            Alertes
            {total > 0 && <span style={{ color: 'var(--red)', fontSize: 16, verticalAlign: 'middle', marginLeft: 8 }}>●{total}</span>}
          </h1>
          <p className="page-sub">Lots périmés et mesures hors seuil</p>
        </div>
      </div>

      <div className="filter-row">
        <span className="filter-label">Pays</span>
        <select
          aria-label="Filtrer par pays"
          value={filtrePays}
          onChange={e => setFiltrePays(e.target.value)}
        >
          <option value="tous">Tous</option>
          {ids.map(p => <option key={p} value={p}>{nom(p)}</option>)}
        </select>
        {!loading && (
          <span className="count-pill">{total} alerte{total > 1 ? 's' : ''}</span>
        )}
      </div>

      {error && <div className="error-banner">{error}</div>}

      {loading ? (
        <div className="loading"><span className="spinner" />Chargement…</div>
      ) : (
        <>
          <div className="section-label">
            Lots problématiques ({lotsFiltres.length})
          </div>

          {lotsFiltres.length === 0 ? (
            <div className="empty-note">Aucun lot périmé.</div>
          ) : (
            lotsFiltres.map(({ batch: lot, reason, pays: p }) => (
              <div key={`${p}-${lot.id}`} className="alert-card lot">
                <div className="alert-left">
                  <span className="alert-entrepot">Lot {lot.code}</span>
                  <span className="alert-meta">
                    {lot.farm?.name ?? '—'} — {nom(p)} — stocké le {new Date(lot.storage_date).toLocaleDateString('fr-FR')}
                  </span>
                </div>
                <div className="alert-right">
                  <StatutBadge statut={lot.status} />
                  <span className="alert-raison">{reason}</span>
                </div>
              </div>
            ))
          )}

          <div className="section-label">
            Mesures hors seuil ({mesuresFiltrees.length})
          </div>

          {mesuresFiltrees.length === 0 ? (
            <div className="empty-note">Aucune mesure hors seuil.</div>
          ) : (
            mesuresFiltrees.map(({ measurement: mesure, reason, severity, pays: p }) => (
              <div key={`${p}-${mesure.id}`} className="alert-card mesure">
                <div>
                  <div className="alert-left">
                    <span className="alert-entrepot">Entrepôt {mesure.sensor?.warehouse_id ?? '?'}</span>
                    <span className="alert-badge">{severity === 'critical' ? 'CRITIQUE' : 'ALERTE'}</span>
                  </div>
                  <div className="alert-time">
                    {nom(p)} —{' '}
                    {new Date(mesure.timestamp).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                    — {mesure.temperature?.toFixed(1)}°C / {mesure.humidity?.toFixed(1)}%
                  </div>
                </div>
                <span className="alert-detail">{reason}</span>
              </div>
            ))
          )}
        </>
      )}

      <JournalAlertes paysFiltre={filtrePays} />
    </div>
  )
}
