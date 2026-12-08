import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/client'
import type { Farm, Warehouse } from '../types'
import { usePays } from '../hooks/usePays'

interface FormData {
  code: string
  country: string
  farm_id: string
  warehouse_id: string
  storage_date: string
}

const initial: FormData = {
  code: '',
  country: '',
  farm_id: '',
  warehouse_id: '',
  storage_date: new Date().toISOString().slice(0, 10),
}

export default function LotAjout() {
  const { ids, nom } = usePays()
  const [form, setForm] = useState<FormData>(initial)
  const [farms, setFarms] = useState<Farm[]>([])
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  function set<K extends keyof FormData>(key: K, value: FormData[K]) {
    setForm(f => ({ ...f, [key]: value }))
  }

  // L'id technique est attribué par la base, le code (LOT-BR-001…) est saisi ; exploitation et entrepôt sont choisis parmi ceux du pays.
  useEffect(() => {
    setFarms([])
    setWarehouses([])
    setForm(f => ({ ...f, farm_id: '', warehouse_id: '' }))
    if (!form.country) return
    Promise.all([
      api.get<Farm[]>(`/countries/${form.country}/farms`),
      api.get<Warehouse[]>(`/countries/${form.country}/warehouses`),
    ])
      .then(([f, w]) => { setFarms(f.data); setWarehouses(w.data) })
      .catch(() => setError('Impossible de charger les exploitations et entrepôts de ce pays.'))
  }, [form.country])

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError(null)

    api.post(`/countries/${form.country}/batches`, {
      code: form.code.trim(),
      storage_date: new Date(form.storage_date).toISOString(),
      farm_id: Number(form.farm_id),
      warehouse_id: Number(form.warehouse_id),
    })
      .then(() => navigate(`/lots?pays=${form.country}`))
      .catch(err => setError(err?.response?.status === 409
        ? `Le lot ${form.code.trim()} existe déjà.`
        : "Échec de la création du lot. Vérifiez les champs et réessayez."))
      .finally(() => setSubmitting(false))
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Ajouter un lot</h1>
          <p className="page-sub">Créer un nouveau lot de stockage</p>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <form className="lot-form" onSubmit={handleSubmit}>
        <div className="form-grid">
          <label>
            Code du lot
            <input
              type="text"
              required
              maxLength={20}
              placeholder="LOT-BR-002"
              value={form.code}
              onChange={e => set('code', e.target.value)}
            />
          </label>

          <label>
            Pays
            <select required value={form.country} onChange={e => set('country', e.target.value)}>
              <option value="">-- Sélectionner --</option>
              {ids.map(p => <option key={p} value={p}>{nom(p)}</option>)}
            </select>
          </label>

          <label>
            Exploitation
            <select required value={form.farm_id} disabled={!form.country} onChange={e => set('farm_id', e.target.value)}>
              <option value="">-- Sélectionner --</option>
              {farms.map(f => <option key={f.id} value={f.id}>{f.name ?? `#${f.id}`}</option>)}
            </select>
          </label>

          <label>
            Entrepôt
            <select required value={form.warehouse_id} disabled={!form.country} onChange={e => set('warehouse_id', e.target.value)}>
              <option value="">-- Sélectionner --</option>
              {warehouses.map(w => <option key={w.id} value={w.id}>{w.address ?? `Entrepôt #${w.id}`}</option>)}
            </select>
          </label>

          <label>
            Date de stockage
            <input
              type="date"
              required
              value={form.storage_date}
              onChange={e => set('storage_date', e.target.value)}
            />
          </label>
        </div>

        <div className="form-actions">
          <button type="button" className="btn-ghost" onClick={() => navigate(-1)}>
            Annuler
          </button>
          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? 'Création…' : 'Créer le lot'}
          </button>
        </div>
      </form>
    </div>
  )
}
