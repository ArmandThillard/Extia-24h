import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { PasswordResetErrorSchema, PasswordResetSchema, PasswordSchema } from '@extia-gaming/shared'
import { isAxiosError } from 'axios'
import SEOHead from '../components/SEOHead.tsx'
import SupportContact from '../components/SupportContact.tsx'
import { api } from '../services/api.ts'
import styles from './LoginPage.module.css'

export default function ResetPasswordPage() {
  const [token, setToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token'))
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{message:string; contactSupport:boolean} | null>(null)
  const [success, setSuccess] = useState(false)
  const validToken = PasswordResetSchema.shape.token.safeParse(token).success

  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`)
    }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!validToken || !token) {
      setError({message:'Ce lien est invalide.',contactSupport:true})
      return
    }
    if (!PasswordSchema.safeParse(password).success) {
      setError({message:'Le mot de passe ne respecte pas les règles indiquées.',contactSupport:false})
      return
    }
    setBusy(true)
    try {
      await api.post('/auth/password-reset', { token, password })
      setToken(null)
      setPassword('')
      setSuccess(true)
    } catch (error) {
      const result = PasswordResetErrorSchema.safeParse(isAxiosError(error) ? error.response?.data : null)
      if (result.success && result.data.code === 'PASSWORD_RESET_USED') {
        setError({message:'Ce lien a déjà été utilisé.',contactSupport:true})
      } else if (result.success && result.data.code === 'PASSWORD_RESET_EXPIRED') {
        setError({message:'Ce lien a expiré.',contactSupport:true})
      } else if (result.success && result.data.code === 'PASSWORD_RESET_INVALID') {
        setError({message:'Ce lien est invalide.',contactSupport:true})
      } else {
        setError({message:'Impossible de réinitialiser le mot de passe. Veuillez réessayer.',contactSupport:false})
      }
    } finally {
      setBusy(false)
    }
  }

  return <div className={styles.page}>
    <SEOHead title="Réinitialiser le mot de passe" description="Choisissez un nouveau mot de passe." canonicalPath="/reset-password" />
    <div className={styles.card}>
      <h1 className={styles.title} id="reset-title">Réinitialiser le mot de passe</h1>
      {success ? <p role="status">Votre mot de passe a été modifié. <Link to="/login">Se connecter</Link></p> : !validToken ? (
        <p className={styles.error} role="alert">Ce lien est invalide. Pour en obtenir un nouveau, <SupportContact />.</p>
      ) : (
        <form className={styles.form} onSubmit={submit} aria-labelledby="reset-title">
          <div className={styles.field}>
            <label className={styles.label} htmlFor="new-password">Nouveau mot de passe</label>
            <input className={styles.input} id="new-password" name="password" type={visible ? 'text' : 'password'}
              autoComplete="new-password" required minLength={PasswordSchema.minLength ?? undefined}
              maxLength={PasswordSchema.maxLength ?? undefined} value={password}
              onChange={event => setPassword(event.target.value)} aria-describedby="password-rules" />
            <p id="password-rules">Le mot de passe doit contenir de {PasswordSchema.minLength} à {PasswordSchema.maxLength} caractères.</p>
            <button type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>Afficher le mot de passe</button>
          </div>
          {error && <p className={styles.error} role="alert">{error.message}{error.contactSupport && <> Pour en obtenir un nouveau, <SupportContact />.</>}</p>}
          <button type="submit" className={styles.submitBtn} disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer le mot de passe'}</button>
        </form>
      )}
    </div>
  </div>
}
