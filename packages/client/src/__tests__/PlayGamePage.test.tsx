import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../test-utils.tsx'
import PlayGamePage from '../pages/PlayGamePage.tsx'

vi.mock('../hooks/usePlatform.ts',()=>({usePlatform:()=>({data:{settings:{proofRequired:false}},isPending:false,isError:false})}))
vi.mock('../hooks/useAuth.ts', () => ({ useAuth: () => ({ user: { id: 1, login: 'Player' } }) }))
vi.mock('../hooks/useUsers.ts', () => ({ useUsers: () => ({ data: [] }) }))

const mockUseGame = vi.fn()
const mockUseSubmitPlay = vi.fn()
const mockUseParams = vi.fn()
const mockNavigate = vi.fn()

vi.mock('../hooks/useGames.ts', () => ({
  useGame: (id: number) => mockUseGame(id),
  useSubmitPlay: () => mockUseSubmitPlay(),
}))

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return {
    ...actual,
    useParams: () => mockUseParams(),
    useNavigate: () => mockNavigate,
  }
})

const mockGame = {
  id: 1,
  nom: 'League of Legends',
  imageUrl: null,
  happyHourStart: null,
  happyHourEnd: null,
  gameTypes: [
    { id: 1, name: '5v5 Classique', calculType: 'BOOLEAN', calculConfig: { type: 'BOOLEAN', trueValue: 100, falseValue: 0 }, win: 'Nexus', team: true, videoGameId: 1 },
    { id: 2, name: 'ARAM', calculType: 'NUMBER', calculConfig: { type: 'NUMBER', multiplier: 1 }, win: 'Nexus', team: true, videoGameId: 1 },
  ],
  totalScore: 0,
  rankings: [],
}

describe('PlayGamePage', () => {
  beforeEach(() => {
    mockUseParams.mockReturnValue({ id: '1' })
    mockUseGame.mockReturnValue({ data: mockGame, isLoading: false, isError: false })
    mockUseSubmitPlay.mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue({ id: 1, score: 100, happyHourApplied: false, originalScore: 100 }),
      isPending: false,
    })
    mockNavigate.mockReset()
  })

  it('affiche le prochain palier et la validation automatique après une déclaration', async () => {
    mockUseSubmitPlay.mockReturnValue({mutateAsync:vi.fn().mockResolvedValue({id:1,status:'APPROVED',honor:{totalPoints:125,current:{name:'Découvreur',points:100},next:{name:'Expert',points:200},remaining:75}}),isPending:false})
    renderWithProviders(<PlayGamePage/>,{initialEntries:['/jeux/1/jouer?gameTypeId=2']})
    await userEvent.type(screen.getByLabelText(/score obtenu/i),'125')
    await userEvent.click(screen.getByRole('button',{name:/soumettre/i}))
    expect(await screen.findByRole('dialog')).toHaveTextContent('75 points')
    expect(screen.getByRole('dialog')).toHaveTextContent('Expert')
    expect(screen.getByRole('progressbar', {name:'Progression vers Expert'})).toHaveAttribute('value', '25')
    expect(screen.getByText('Palier actuel')).toBeInTheDocument()
    expect(screen.getByText(/Partie validée automatiquement/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button',{name:'Continuer'}))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
  it.each([
    [{totalPoints:25,current:null,next:{name:'Découvreur',points:100},remaining:75}, 'Votre aventure commence', true],
    [{totalPoints:250,current:{name:'Expert',points:200},next:null,remaining:0}, 'Vous avez atteint le dernier palier honorifique !', false],
  ])('présente la progression avant le premier palier et après le dernier', async (honor, message, hasNext) => {
    mockUseSubmitPlay.mockReturnValue({mutateAsync:vi.fn().mockResolvedValue({id:1,status:'APPROVED',honor}),isPending:false})
    renderWithProviders(<PlayGamePage/>,{initialEntries:['/jeux/1/jouer?gameTypeId=2']})
    await userEvent.type(screen.getByLabelText(/score obtenu/i),'25')
    await userEvent.click(screen.getByRole('button',{name:/soumettre/i}))
    expect(await screen.findByText(message)).toBeInTheDocument()
    if (hasNext) expect(screen.getByRole('progressbar', {name:'Progression vers Découvreur'})).toHaveAttribute('value', '25')
    else expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
  it('renders heading', () => {
    renderWithProviders(<PlayGamePage />, { initialEntries: ['/jeux/1/jouer?gameTypeId=1'] })
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
  })

  it('renders game type selector', () => {
    renderWithProviders(<PlayGamePage />, { initialEntries: ['/jeux/1/jouer?gameTypeId=1'] })
    expect(screen.getByLabelText(/mode de jeu/i)).toBeInTheDocument()
  })

  it('renders score input for NUMBER type', () => {
    renderWithProviders(<PlayGamePage />, { initialEntries: ['/jeux/1/jouer?gameTypeId=2'] })
    expect(screen.getByLabelText(/score obtenu/i)).toBeInTheDocument()
  })

  it('calls submitPlay with NUMBER payload', async () => {
    const mockMutate = vi.fn().mockResolvedValue({ id: 1 })
    mockUseSubmitPlay.mockReturnValue({ mutateAsync: mockMutate, isPending: false })

    const user = userEvent.setup()
    renderWithProviders(<PlayGamePage />, { initialEntries: ['/jeux/1/jouer?gameTypeId=2'] })

    await user.clear(screen.getByLabelText(/score obtenu/i))
    await user.type(screen.getByLabelText(/score obtenu/i), '250')
    await user.click(screen.getByRole('button', { name: /soumettre/i }))

    await waitFor(() =>
      expect(mockMutate).toHaveBeenCalledWith(
        expect.objectContaining({ calculType: 'NUMBER', value: 250, gameTypeId: 2 })
      )
    )
  })

  it('shows success message after submit', async () => {
    const mockMutate = vi.fn().mockResolvedValue({ id: 1 })
    mockUseSubmitPlay.mockReturnValue({ mutateAsync: mockMutate, isPending: false })

    const user = userEvent.setup()
    renderWithProviders(<PlayGamePage />, { initialEntries: ['/jeux/1/jouer?gameTypeId=2'] })

    await user.type(screen.getByLabelText(/score obtenu/i), '100')
    await user.click(screen.getByRole('button', { name: /soumettre/i }))

    await waitFor(() =>
      expect(screen.getByRole('status')).toBeInTheDocument()
    )
  })
})
