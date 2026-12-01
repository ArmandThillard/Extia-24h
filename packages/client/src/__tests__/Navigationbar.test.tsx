import {beforeEach, describe, expect, it, vi} from 'vitest'
import {fireEvent, render, screen} from '@testing-library/react'
import {MemoryRouter} from 'react-router-dom'
import NavigationBar from '../components/Navigationbar'

describe('NavigationBar', () => {
    beforeEach(() => {
        vi.stubGlobal('matchMedia', vi.fn(() => ({
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        })))
    })

    const renderNavigation = () => render(
        <MemoryRouter>
            <NavigationBar user={null} logout={vi.fn()} isAdmin={false} isModerator={false}/>
        </MemoryRouter>
    )

    it('opens the menu and closes it with Escape, restoring button focus', () => {
        renderNavigation()
        const toggle = screen.getByRole('button', {name: 'Ouvrir le menu'})
        expect(toggle).toHaveAttribute('aria-expanded', 'false')
        fireEvent.click(toggle)
        expect(toggle).toHaveAttribute('aria-expanded', 'true')
        const games = screen.getByRole('link', {name: 'Jeux'})
        games.focus()
        fireEvent.keyDown(games, {key: 'Escape'})
        expect(toggle).toHaveAttribute('aria-expanded', 'false')
        expect(toggle).toHaveFocus()
    })

    it('closes after selecting a link, including the current page', () => {
        renderNavigation()
        const toggle = screen.getByRole('button', {name: 'Ouvrir le menu'})
        for (const name of ['Accueil', 'Jeux', 'Se connecter', 'Extia']) {
            fireEvent.click(toggle)
            fireEvent.click(screen.getByRole('link', {name}))
            expect(toggle).toHaveAttribute('aria-expanded', 'false')
        }
        expect(screen.queryByRole('link', {name: /Modération/})).not.toBeInTheDocument()
        expect(screen.queryByRole('link', {name: /Admin/})).not.toBeInTheDocument()
    })

    it('places the Extia link between the admin menu and the user profile', () => {
        render(
            <MemoryRouter>
                <NavigationBar
                    user={{id: 2, login: 'admin', email: 'admin@extia.fr', firstname: 'Super', lastname: 'Admin', intern: true, role: {id: 2, name: 'admin'}}}
                    logout={vi.fn()}
                    isAdmin={true}
                    isModerator={true}
                />
            </MemoryRouter>
        )

        const logo = screen.getByRole('link', {name: 'Extia'})
        expect(logo).toHaveAttribute('href', 'https://www.extia-group.com/')
        expect(logo).toHaveAttribute('target', '_blank')
        expect(logo).toHaveAttribute('rel', 'noopener noreferrer')
        expect(screen.getByRole('img', {name: 'Extia'})).toHaveAttribute('src', '/branding/logo-extia.png')
        expect(screen.getByRole('link', {name: /Admin/}).compareDocumentPosition(logo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
        expect(logo.compareDocumentPosition(screen.getByRole('link', {name: 'Profil de admin'})) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })
})
