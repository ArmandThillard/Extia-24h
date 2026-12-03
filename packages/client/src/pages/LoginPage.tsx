import { useState, type FormEvent } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.ts'
import SEOHead from '../components/SEOHead.tsx'
import SupportContact from '../components/SupportContact.tsx'
import styles from './LoginPage.module.css'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location=useLocation()
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const data = new FormData(e.currentTarget)
    const email = data.get('email') as string
    const password = data.get('password') as string

    setIsSubmitting(true)
    try {
      await login(email, password)
      const from=location.state?.from
      const path=typeof from==='string'?from:from?.pathname
      navigate(typeof path==='string'&&path.startsWith('/')&&!path.startsWith('//')?path:'/')
    } catch {
      setError('Email ou mot de passe incorrect.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className={styles.page}>
      <SEOHead
        title="Connexion"
        description="Connectez-vous à l'événement Extia Gaming 24h."
        canonicalPath="/login"
      />

      <div className={styles.card}>
        <h1 className={styles.title} id="login-title">Connexion</h1>
        <p className={styles.subtitle}>Bon retour parmi nous !</p>

        <form
          className={styles.form}
          onSubmit={handleSubmit}
          noValidate
          aria-labelledby="login-title"
        >
          <div className={styles.field}>
            <label className={styles.label} htmlFor="email">
              Adresse email
            </label>
            <input
              className={styles.input}
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              aria-describedby={error ? 'login-error' : undefined}
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="password">
              Mot de passe
            </label>
            <input
              className={styles.input}
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              aria-describedby={error ? 'login-error' : undefined}
            />
          </div>

          {error && (
            <p
              id="login-error"
              className={styles.error}
              role="alert"
              aria-live="assertive"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            className={styles.submitBtn}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>

        <p className={styles.footer}>
          Mot de passe oublié ?<br /> <SupportContact informal /> en indiquant ton pseudo.<br /> <b>Ne crée pas de nouveau compte.</b> <br /> Si la réponse tarde trop, contacte @Lead sur <a href="https://discord.com/channels/1567921940188897520/1567921940923027566">ce salon Discord</a>.
        </p>

        <p className={styles.footer}>
          Pas encore de compte ?{' '}
          <Link to="/register">Créer un compte</Link>
        </p>
      </div>
    </div>
  )
}
