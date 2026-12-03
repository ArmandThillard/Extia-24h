import {PlayerExtras} from '../components/CommunityContent.tsx'
import {Link} from 'react-router-dom'
import {useState} from 'react'
import SEOHead from '../components/SEOHead.tsx'
import {useAuth} from '../hooks/useAuth.ts'
import {usePersonalHonorProgress, usePersonalLeaderboard} from '../hooks/useLeaderboard.ts'
import {points} from '../hooks/usePlatform.ts'
import styles from './LeaderboardPage.module.css'
import PersonalSessions from '../components/PersonalSessions.tsx'

export default function PersonalLeaderboardPage() {
  const {user} = useAuth()
  const [page, setPage] = useState(1)
  const result = usePersonalLeaderboard(user?.id, page)
  const honor = usePersonalHonorProgress(user?.id)
  const ranking = {...result, data: result.data?.ranking}

  return <div className={styles.page}>
    <SEOHead title="Mon classement" description="Votre position dans le classement général." canonicalPath="/classement/me"/>
    <Link className={styles.backLink} to="/classement">← Retour au classement</Link>
    <header className={styles.header}>
      <h1 className={styles.title}>Mon classement</h1>
      <p className={styles.subtitle}>Votre classement global, tous jeux confondus (parties + bonus).</p>
    </header>
    {ranking.isLoading && <p className={styles.state} role="status">Chargement de votre classement…</p>}
    {ranking.isError && <div className={styles.stateError}>
      <p role="alert">Impossible de charger votre classement.</p>
      <button type="button" className={styles.personalButton} disabled={ranking.isFetching}
        onClick={() => void ranking.refetch()}>Réessayer</button>
    </div>}
    {ranking.data && !ranking.isError && <section className={styles.personalCard} aria-label="Votre classement personnel">
      <h2 className={styles.playerName}>{ranking.data.login}</h2>
      <p className={styles.playerSub}>{user?.firstname} {user?.lastname}</p>
      <dl className={styles.personalStats}>
        <div><dt>Position au classement général</dt><dd>{ranking.data.rank.toLocaleString('fr-FR')}{ranking.data.rank === 1 ? 'er' : 'e'}</dd></div>
        <div><dt>Score total</dt><dd>{ranking.data.totalScore.toLocaleString('fr-FR')} pts</dd></div>
        <div>
          <dt>Palier honorifique atteint</dt>
          <dd className={styles.honorProgress}>
            {honor.isLoading && <p className={styles.honorDescription} role="status">Chargement de votre progression…</p>}
            {honor.isError && <div className={styles.honorError}>
              <p role="alert">Impossible de charger votre progression des paliers.</p>
              <button type="button" className={styles.personalButton} disabled={honor.isFetching}
                onClick={() => void honor.refetch()}>Réessayer</button>
            </div>}
            {honor.data && !honor.isError && (
              !honor.data.current && !honor.data.next
                ? <p className={styles.honorDescription}>Aucun palier honorifique n’est configuré.</p>
                : <>
                  {honor.data.current
                    ? <p>{honor.data.current.name}</p>
                    : <p className={styles.honorDescription}>Tu n'as pas encore atteint de palier.</p>}
                  {honor.data.next
                    ? <p className={styles.honorDescription}>Prochain palier : <strong>{honor.data.next.name}</strong> — encore <strong>{points(honor.data.remaining)} points</strong>.</p>
                    : <p className={styles.honorDescription}>Tu as atteint le dernier palier honorifique !</p>}
                </>
            )}
          </dd>
        </div>
      </dl>
    </section>}
    {result.data && !result.isError && <PersonalSessions data={result.data} page={page} setPage={setPage} isFetching={result.isFetching}/>}
    {user && <PlayerExtras userId={user.id} details />}
  </div>
}
