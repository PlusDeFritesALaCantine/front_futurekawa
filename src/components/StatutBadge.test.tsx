import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import StatutBadge from './StatutBadge'

describe('StatutBadge', () => {
  it('affiche Conforme avec les bonnes classes', () => {
    const { container } = render(<StatutBadge statut="ok" />)
    expect(screen.getByText('Conforme')).toBeTruthy()
    expect(container.firstChild).toHaveClass('badge', 'ok')
  })

  it('affiche Périmé avec les bonnes classes', () => {
    const { container } = render(<StatutBadge statut="expired" />)
    expect(screen.getByText('Périmé')).toBeTruthy()
    expect(container.firstChild).toHaveClass('badge', 'expired')
  })

  it('affiche Alerte avec les bonnes classes', () => {
    const { container } = render(<StatutBadge statut="in_alert" />)
    expect(screen.getByText('Alerte')).toBeTruthy()
    expect(container.firstChild).toHaveClass('badge', 'in_alert')
  })

  it('affiche Indisponible', () => {
    const { container } = render(<StatutBadge statut="unavailable" />)
    expect(screen.getByText('Indisponible')).toBeTruthy()
    expect(container.firstChild).toHaveClass('badge', 'unavailable')
  })

  it('contient un badge-dot', () => {
    const { container } = render(<StatutBadge statut="ok" />)
    const dot = container.querySelector('.badge-dot')
    expect(dot).toBeTruthy()
  })
})
