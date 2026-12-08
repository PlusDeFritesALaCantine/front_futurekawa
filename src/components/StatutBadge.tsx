import type { Statut } from '../types'

const LABELS: Record<Statut, string> = {
  ok: 'Conforme',
  in_alert: 'Alerte',
  expired: 'Périmé',
  unavailable: 'Indisponible',
}

interface StatutBadgeProps {
  statut: Statut
}

export default function StatutBadge({ statut }: StatutBadgeProps) {
  return (
    <span className={`badge ${statut}`}>
      <span className="badge-dot" />
      {LABELS[statut] ?? statut}
    </span>
  )
}
