import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../test-utils.tsx'
import LoginPage from '../pages/LoginPage.tsx'

const mockLogin = vi.fn()
const mockNavigate = vi.fn()

vi.mock('../hooks/useAuth.ts', () => ({
  useAuth: () => ({ login: mockLogin, user: null, isLoading: false }),
}))

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => mockNavigate }
})

describe('LoginPage', () => {
  beforeEach(() => {
    mockLogin.mockReset()
    mockNavigate.mockReset()
    vi.stubEnv('VITE_SUPPORT_EMAIL', 'support@example.test')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('renders email and password fields', () => {
    renderWithProviders(<LoginPage />)
    expect(screen.getByLabelText(/adresse email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/mot de passe/i)).toBeInTheDocument()
  })

  it('renders submit button', () => {
    renderWithProviders(<LoginPage />)
    expect(screen.getByRole('button', { name: /se connecter/i })).toBeInTheDocument()
  })

  it('calls login and navigates on success', async () => {
    mockLogin.mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderWithProviders(<LoginPage />)

    await user.type(screen.getByLabelText(/adresse email/i), 'alice@test.com')
    await user.type(screen.getByLabelText(/mot de passe/i), 'password123')
    await user.click(screen.getByRole('button', { name: /se connecter/i }))

    await waitFor(() => expect(mockLogin).toHaveBeenCalledWith('alice@test.com', 'password123'))
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/'))
  })

  it('shows error message on login failure', async () => {
    mockLogin.mockRejectedValue(new Error('Invalid credentials'))
    const user = userEvent.setup()
    renderWithProviders(<LoginPage />)

    await user.type(screen.getByLabelText(/adresse email/i), 'bad@test.com')
    await user.type(screen.getByLabelText(/mot de passe/i), 'wrong')
    await user.click(screen.getByRole('button', { name: /se connecter/i }))

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/email ou mot de passe incorrect/i)
    )
  })

  it('has link to registration page', () => {
    renderWithProviders(<LoginPage />)
    expect(screen.getByRole('link', { name: /créer un compte/i })).toBeInTheDocument()
  })

  it('shows password recovery instructions and support contacts', () => {
    renderWithProviders(<LoginPage />)
    expect(screen.getByRole('link', { name: 'support@example.test' }))
      .toHaveAttribute('href', 'mailto:support@example.test')
    expect(screen.getByText(/en indiquant ton pseudo/i)).toHaveTextContent(
      'Ne crée pas de nouveau compte. Si la réponse tarde trop, contacte @Lead sur ce salon Discord.'
    )
    expect(screen.getByRole('link', { name: 'ce salon Discord' }))
      .toHaveAttribute('href', 'https://discord.com/channels/1567921940188897520/1567921940923027566')
  })

  it.each(['', 'adresse invalide'])('reports an unavailable support address when configuration is invalid', (email) => {
    vi.stubEnv('VITE_SUPPORT_EMAIL', email)
    renderWithProviders(<LoginPage />)
    expect(screen.getByText(/l’adresse du support n’est pas configurée/i)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /support@/i })).not.toBeInTheDocument()
  })
})
