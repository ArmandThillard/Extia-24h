vi.mock('../components/CommunityContent.tsx',()=>({PlayerExtras:()=>null,GroupsLeaderboard:()=>null,GroupFilter:()=>null}))
import {beforeEach, describe, expect, it, vi} from 'vitest'
import {fireEvent, screen, waitFor} from '@testing-library/react'
import {Route, Routes} from 'react-router-dom'
import {renderWithProviders} from '../test-utils.tsx'
import LeaderboardPage from '../pages/LeaderboardPage.tsx'
import PersonalLeaderboardPage from '../pages/PersonalLeaderboardPage.tsx'
import ProtectedRoute from '../components/ProtectedRoute.tsx'
import {api} from '../services/api.ts'

const auth = vi.hoisted(() => ({user: null as null | {id: number}}))
vi.mock('../hooks/useAuth.ts', () => ({useAuth: () => ({user: auth.user, isLoading: false})}))
vi.mock('../hooks/useGames.ts', () => ({useGames: () => ({data: []})}))
vi.mock('../services/api.ts', () => ({api: {get: vi.fn()}}))

function renderPages(path = '/classement') {
  return renderWithProviders(<Routes>
    <Route path="/classement" element={<LeaderboardPage/>}/>
    <Route element={<ProtectedRoute/>}>
      <Route path="/classement/me" element={<PersonalLeaderboardPage/>}/>
    </Route>
    <Route path="/login" element={<p>Connexion requise</p>}/>
  </Routes>, {initialEntries: [path]})
}

describe('Personal leaderboard', () => {
  beforeEach(() => {
    auth.user = {id: 7}
    vi.mocked(api.get).mockReset().mockImplementation(async (url) => ({data: url.startsWith('/api/leaderboard/me?')
      ? {sessions: [], page: 1, hasNextPage: false, ranking: {userId: 7, login: 'alice', firstname: 'Alice', lastname: 'Martin', rank: 150, totalScore: 0}}
      : url === '/api/leaderboard/me/honor' ? {honor: {totalPoints: 0, current: null, next: null, remaining: 0}}
      : url.includes('/sessions') ? {sessions: [], page: 1, hasNextPage: false} : {rankings: []}}))
  })

  it('opens personal details from the leaderboard button', async () => {
    renderPages()
    fireEvent.click(screen.getByRole('link', {name: 'Mon classement et mes parties'}))
    expect(await screen.findByText('alice')).toBeInTheDocument()
    expect(screen.getByText('150e')).toBeInTheDocument()
    expect(screen.getByText('0 pts')).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('/api/leaderboard/me?page=1')
    fireEvent.click(screen.getByRole('link', {name: /Retour au classement/}))
    expect(screen.getByRole('heading', {name: 'Classements'})).toBeInTheDocument()
  })

  it('hides the button for anonymous visitors', () => {
    auth.user = null
    renderPages()
    expect(screen.queryByRole('link', {name: 'Mon classement et mes parties'})).not.toBeInTheDocument()
  })

  it('protects direct access for anonymous visitors', () => {
    auth.user = null
    renderPages('/classement/me')
    expect(screen.getByText('Connexion requise')).toBeInTheDocument()
    expect(api.get).not.toHaveBeenCalled()
  })

  it('shows a loading state', () => {
    vi.mocked(api.get).mockImplementation(() => new Promise(() => {}))
    renderPages('/classement/me')
    expect(screen.getByText('Chargement de votre classement…')).toBeInTheDocument()
  })

  it('offers retry when the request fails', async () => {
    vi.mocked(api.get).mockRejectedValue(new Error('Network error'))
    renderPages('/classement/me')
    expect(await screen.findByText('Impossible de charger votre classement.')).toBeInTheDocument()
    expect(screen.getByRole('button', {name: 'Réessayer'})).toBeInTheDocument()
  })

  it.each([
    [{totalPoints: 0, current: null, next: {name: 'Bronze', points: 10}, remaining: 10}, 'Vous n’avez pas encore atteint de palier.', 'Prochain palier : Bronze — encore 10 points.'],
    [{totalPoints: 10, current: {name: 'Bronze', points: 10}, next: {name: 'Argent', points: 50}, remaining: 40}, 'Bronze', 'Prochain palier : Argent — encore 40 points.'],
    [{totalPoints: 50, current: {name: 'Argent', points: 50}, next: null, remaining: 0}, 'Argent', 'Vous avez atteint le dernier palier honorifique !'],
  ])('affiche la progression honorifique', async (progress, current, next) => {
    const original = vi.mocked(api.get).getMockImplementation()!
    vi.mocked(api.get).mockImplementation(async (url, ...args) => url === '/api/leaderboard/me/honor'
      ? {data: {honor: progress}} : original(url, ...args))
    renderPages('/classement/me')
    const label = await screen.findByText('Palier honorifique atteint')
    const details = label.nextElementSibling
    expect(details).not.toBeNull()
    await waitFor(() => expect(details).toHaveTextContent(current))
    expect(details).toHaveTextContent(next)
    expect(label.parentElement?.previousElementSibling).toHaveTextContent('Score total')
    expect(screen.getByText('150e')).toBeInTheDocument()
  })

  it('indique lorsque aucun palier n’est configuré', async () => {
    renderPages('/classement/me')
    expect(await screen.findByText('Aucun palier honorifique n’est configuré.')).toBeInTheDocument()
  })

  it('permet de réessayer la progression sans masquer le classement', async () => {
    const original = vi.mocked(api.get).getMockImplementation()!
    vi.mocked(api.get).mockImplementation(async (url, ...args) => url === '/api/leaderboard/me/honor'
      ? Promise.reject(new Error('Network error')) : original(url, ...args))
    renderPages('/classement/me')
    expect(await screen.findByText('Impossible de charger votre progression des paliers.')).toBeInTheDocument()
    expect(screen.getByText('150e')).toBeInTheDocument()
    vi.mocked(api.get).mockImplementation(original)
    fireEvent.click(screen.getByRole('button', {name: 'Réessayer'}))
    expect(await screen.findByText('Aucun palier honorifique n’est configuré.')).toBeInTheDocument()
  })

  it('affiche un état de chargement pour les paliers', async () => {
    const original = vi.mocked(api.get).getMockImplementation()!
    vi.mocked(api.get).mockImplementation(async (url, ...args) => url === '/api/leaderboard/me/honor'
      ? new Promise(() => {}) : original(url, ...args))
    renderPages('/classement/me')
    expect(await screen.findByText('Chargement de votre progression…')).toBeInTheDocument()
    expect(await screen.findByText('150e')).toBeInTheDocument()
  })
})
