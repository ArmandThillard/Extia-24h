import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../test-utils.tsx'
import ResetPasswordPage from '../pages/ResetPasswordPage.tsx'
import { api } from '../services/api.ts'

vi.mock('../services/api.ts',()=>({api:{post:vi.fn()}}))
const token='a'.repeat(64)
beforeEach(()=>{
  vi.resetAllMocks()
  vi.stubEnv('VITE_SUPPORT_EMAIL','support@example.test')
  window.history.replaceState(null,'',`/reset-password#token=${token}`)
})
afterEach(()=>{
  vi.unstubAllEnvs()
  window.history.replaceState(null,'','/')
})

describe('password reset',()=>{
  it('shows the existing password rules, allows visibility and submits the link token',async()=>{
    vi.mocked(api.post).mockResolvedValue({data:{ok:true}})
    const user=userEvent.setup()
    renderWithProviders(<ResetPasswordPage/>)
    expect(window.location.hash).toBe('')
    expect(screen.getByText(/de 8 à 100 caractères/)).toBeInTheDocument()
    const password=screen.getByLabelText('Nouveau mot de passe')
    expect(password).toHaveAttribute('type','password')
    await user.click(screen.getByRole('button',{name:'Afficher le mot de passe'}))
    expect(password).toHaveAttribute('type','text')
    await user.type(password,'nouveau-mot-de-passe')
    await user.click(screen.getByRole('button',{name:'Enregistrer le mot de passe'}))
    await waitFor(()=>expect(api.post).toHaveBeenCalledWith('/auth/password-reset',{token,password:'nouveau-mot-de-passe'}))
    expect(await screen.findByRole('status')).toHaveTextContent('Votre mot de passe a été modifié')
  })
  it('does not send a password shorter than the existing minimum',async()=>{
    const user=userEvent.setup()
    renderWithProviders(<ResetPasswordPage/>)
    await user.type(screen.getByLabelText('Nouveau mot de passe'),'court')
    await user.click(screen.getByRole('button',{name:'Enregistrer le mot de passe'}))
    expect(api.post).not.toHaveBeenCalled()
  })
  it.each([
    ['PASSWORD_RESET_USED','Ce lien a déjà été utilisé.'],
    ['PASSWORD_RESET_EXPIRED','Ce lien a expiré.'],
    ['PASSWORD_RESET_INVALID','Ce lien est invalide.'],
  ])('explains why a link cannot be used (%s)',async(code,message)=>{
    vi.mocked(api.post).mockRejectedValue(Object.assign(new Error('request failed'),{isAxiosError:true,response:{data:{code}}}))
    const user=userEvent.setup()
    renderWithProviders(<ResetPasswordPage/>)
    await user.type(screen.getByLabelText('Nouveau mot de passe'),'nouveau-mot-de-passe')
    await user.click(screen.getByRole('button',{name:'Enregistrer le mot de passe'}))
    const alert=await screen.findByRole('alert')
    expect(alert).toHaveTextContent(message)
    expect(alert).toHaveTextContent('Pour en obtenir un nouveau')
    expect(screen.getByRole('link',{name:'support@example.test'})).toHaveAttribute('href','mailto:support@example.test')
  })
  it('immediately directs an invalid link to support without submitting a password',()=>{
    window.history.replaceState(null,'','/reset-password#token=invalid')
    renderWithProviders(<ResetPasswordPage/>)
    expect(screen.getByRole('alert')).toHaveTextContent(/lien est invalide.*obtenir un nouveau/i)
    expect(screen.getByRole('link',{name:'support@example.test'})).toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalled()
  })
  it('does not expose internal error details when the reset service fails',async()=>{
    vi.mocked(api.post).mockRejectedValue(Object.assign(new Error('request failed'),{isAxiosError:true,response:{data:{error:'Compte alice@example.test introuvable'}}}))
    const user=userEvent.setup()
    renderWithProviders(<ResetPasswordPage/>)
    await user.type(screen.getByLabelText('Nouveau mot de passe'),'nouveau-mot-de-passe')
    await user.click(screen.getByRole('button',{name:'Enregistrer le mot de passe'}))
    const alert=await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Impossible de réinitialiser le mot de passe. Veuillez réessayer.')
    expect(alert).not.toHaveTextContent('alice@example.test')
  })
})
