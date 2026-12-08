import { useCallback, useEffect, useState } from 'react'
import api from '../api/client'
import type { AlerteJournal, AlerteStatut, Page, Pays } from '../types'
import { statutAlerte } from '../types'
import { usePays } from '../hooks/usePays'

type AlerteDuPays = AlerteJournal & { pays: Pays }
const PAGE_SIZE = 20

const LIBELLE_STATUT: Record<AlerteStatut, string> = {
  open: 'Ouverte',
  ended: 'Clôturée',
}

function dateCourte(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
}

/**
 * Journal des alertes persistées : historique et clôture.
 *
 * Distinct de la vue du dessus, qui montre l'état courant recalculé. Ici chaque
 * alerte a une identité et un cycle de vie, donc une trace : qui l'a clôturée,
 * quand, et si un e-mail est parti.
 */
export default function JournalAlertes({ paysFiltre }: { paysFiltre: string }) {
  const [statut, setStatut] = useState<AlerteStatut | 'tous'>('open')
  const [page, setPage] = useState(0)
  const [donnees, setDonnees] = useState<AlerteDuPays[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [enCours, setEnCours] = useState<number | null>(null)

  const { ids, nom } = usePays()
  const cibles = paysFiltre === 'tous' ? ids : [Number(paysFiltre)]

  const charger = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params: Record<string, string | number> = { limit: PAGE_SIZE, offset: page * PAGE_SIZE }
      if (statut !== 'tous') params.status = statut

      const reponses = await Promise.all(
        cibles.map(p =>
          api.get<Page<AlerteJournal>>(`/countries/${p}/alerts/journal`, { params })
            .then(r => ({ ...r.data, items: r.data.items.map(a => ({ ...a, pays: p })) }))
            .catch(() => ({ items: [] as AlerteDuPays[], total: 0, limit: PAGE_SIZE, offset: 0 }))
        )
      )
      const items = reponses.flatMap(r => r.items)
      items.sort((a, b) => (b.start_date ?? '').localeCompare(a.start_date ?? ''))
      setDonnees(items)
      setTotal(reponses.reduce((s, r) => s + r.total, 0))
    } catch {
      setError('Impossible de charger le journal des alertes.')
    } finally {
      setLoading(false)
    }
  }, [paysFiltre, statut, page, ids.join()])

  useEffect(() => { charger() }, [charger])
  useEffect(() => { setPage(0) }, [paysFiltre, statut])

  async function cloturer(alerte: AlerteDuPays) {
    setEnCours(alerte.id)
    setError(null)
    try {
      await api.patch(`/countries/${alerte.pays}/alerts/${alerte.id}/end`, { by: 'Interface siège' })
      await charger()
    } catch {
      setError(`Impossible de clôturer l’alerte #${alerte.id}.`)
    } finally {
      setEnCours(null)
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div style={{ marginTop: 32 }}>
      <div className="section-label">Journal des alertes ({total})</div>

      <div className="filter-row">
        <span className="filter-label">Statut</span>
        <select
          aria-label="Filtrer par statut"
          value={statut}
          onChange={e => setStatut(e.target.value as AlerteStatut | 'tous')}
        >
          <option value='open'>Ouvertes</option>
          <option value='ended'>Clôturées</option>
          <option value="tous">Toutes</option>
        </select>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {loading ? (
        <div className="loading"><span className="spinner" />Chargement…</div>
      ) : donnees.length === 0 ? (
        <div className="empty-note">Aucune alerte dans ce filtre.</div>
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Déclenchée</th>
                  <th>Pays</th>
                  <th>Type</th>
                  <th>Sévérité</th>
                  <th>Message</th>
                  <th>Statut</th>
                  <th>E-mail</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {donnees.map(a => {
                  const s = statutAlerte(a)
                  return (
                    <tr key={`${a.pays}-${a.id}`}>
                      <td className="cell-mono">{dateCourte(a.start_date)}</td>
                      <td className="cell-muted">{nom(a.pays)}</td>
                      <td>{a.type}</td>
                      <td className={a.severity === 'critical' ? 'cell-alert' : ''}>
                        {a.severity}
                      </td>
                      <td>{a.message}</td>
                      <td>
                        {LIBELLE_STATUT[s]}
                        {a.ended_by && <span className="cell-muted"> — {a.ended_by}</span>}
                      </td>
                      <td className="cell-muted">{a.email_sent_date ? 'envoyé' : '—'}</td>
                      <td>
                        {s === 'open' && (
                          <button
                            className="btn-ghost"
                            disabled={enCours === a.id}
                            onClick={() => cloturer(a)}
                          >
                            Clôturer
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="pagination">
              <button className="btn-ghost" disabled={page <= 0} onClick={() => setPage(p => p - 1)}>
                ← Précédent
              </button>
              <span className="pagination-info">Page {page + 1} / {totalPages}</span>
              <button
                className="btn-ghost"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage(p => p + 1)}
              >
                Suivant →
              </button>
            </div>
          )}
        </>
      )}

      <div className="empty-note" style={{ marginTop: 12, textAlign: 'left' }}>
        Clôturer une alerte ne corrige pas la cause : si l’anomalie est toujours
        présente dans les relevés, le cycle de vérification suivant rouvrira une alerte.
      </div>
    </div>
  )
}
