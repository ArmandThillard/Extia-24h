import {useState,type FormEvent} from 'react'
import {ACCESS_ROLES,PasswordRecoveryResultSchema,type PasswordRecoveryResult} from '@extia-gaming/shared'
import {usePlatform,usePlatformAction,dateTime} from '../../hooks/usePlatform.ts'
import {useAuth} from '../../hooks/useAuth.ts'
import {api} from '../../services/api.ts'
import type {UserPublic} from '@extia-gaming/shared'
import s from '../Platform.module.css'
import styles from './AccessPanel.module.css'

interface AccessUser {id:number;login:string;email:string;roleId:number}
interface RoleEntry {id:number;previousRoleId:number;roleId:number;reason:string;createdAt:string;actor:{id:number;login:string}}
const roleName=(id:number)=>ACCESS_ROLES.find(r=>r.id===id)?.name??`Rôle ${id}`
export default function AccessPanel() {
  const [search,setSearch]=useState(''),[selected,setSelected]=useState<AccessUser|null>(null),action=usePlatformAction(),auth=useAuth()
  const [recovery,setRecovery]=useState<PasswordRecoveryResult|null>(null),[copyError,setCopyError]=useState(''),recoveryAction=usePlatformAction()
  const query=usePlatform<{users:AccessUser[]}>(`/api/admin/access/users?search=${encodeURIComponent(search.trim())}`)
  const history=usePlatform<{entries:RoleEntry[]}>(`/api/admin/access/users/${selected?.id??0}/history`,Boolean(selected))
  async function save(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();if(!selected)return
    const d=new FormData(e.currentTarget),roleId=Number(d.get('roleId')),reason=String(d.get('reason')).trim()
    if(roleId===selected.roleId)return
    if(!confirm(`Changer le rôle de ${selected.login} (${selected.email}) : ${roleName(selected.roleId)} → ${roleName(roleId)} ? Le changement prend effet immédiatement.`))return
    if(await action.run(async()=>{
      await api.put(`/api/admin/access/users/${selected.id}/role`,{roleId,reason})
      if(auth.user?.id===selected.id)auth.updateUser((await api.get<{user:UserPublic}>('/auth/me')).data.user)
    }))setSelected({...selected,roleId})
  }
  async function prepareReset(user:AccessUser) {
    setRecovery(null);setCopyError('')
    if(!confirm(`Réinitialisation du compte ${user.login}.\nAdresse enregistrée : ${user.email}\n\nVérifiez que la demande a été envoyée depuis cette même adresse. Confirmez-vous cette vérification ?`))return
    await recoveryAction.run(async()=>{
      const {data:csrf}=await api.get<{token:string}>('/api/admin/access/recovery-csrf')
      const {data}=await api.post('/api/admin/access/users/'+user.id+'/password-recovery',{expectedEmail:user.email},{headers:{'x-csrf-token':csrf.token}})
      setRecovery(PasswordRecoveryResultSchema.parse(data))
    })
  }
  const resetUrl=recovery?`${window.location.origin}/reset-password#token=${recovery.token}`:''
  const message=recovery?`Objet : Réinitialisation de votre mot de passe\n\nBonjour,\n\nÀ la suite de votre demande, vous pouvez choisir un nouveau mot de passe à l’aide du lien ci-dessous. Ce lien expirera 30 minutes après sa création, le ${new Date(recovery.expiresAt).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'long'})} :\n\n${resetUrl}\n\nSi vous n’êtes pas à l’origine de cette demande, ignorez ce courriel et ne cliquez pas sur le lien. Tant que le lien n’est pas utilisé, votre mot de passe reste inchangé.`:''
  async function copyMessage() {
    setCopyError('')
    try {await navigator.clipboard.writeText(message)}
    catch {setCopyError('Impossible de copier le message. Sélectionnez-le et copiez-le manuellement.')}
  }
  return <section className={s.section}><h2>Utilisateurs et accès</h2><p>Recherchez un compte par pseudo ou email. Tout changement de rôle est confirmé et journalisé avec son motif. Le dernier administrateur conserve son accès.</p>
    <label className={s.field}>Rechercher un pseudo ou un email<input maxLength={100} value={search} onChange={e=>setSearch(e.target.value)}/></label>
    {query.isLoading&&<p role="status">Chargement des comptes…</p>}{query.isError&&<p role="alert">Impossible de charger les comptes. <button className={s.button} onClick={()=>void query.refetch()}>Réessayer</button></p>}{query.data?.users.length===0&&<p>Aucun compte ne correspond à votre recherche.</p>}
    <div style={{overflowX:'auto'}}><table className={s.reportTable}><thead><tr><th>Pseudo</th><th>Email</th><th>Rôle</th><th>Action</th></tr></thead><tbody>{query.data?.users.map(u=><tr key={u.id}><td>{u.login}</td><td>{u.email}</td><td>{roleName(u.roleId)}</td><td><div className={s.actions}><button className={s.button} onClick={()=>setSelected(u)}>Gérer les accès de {u.login}</button><button type="button" className={`${s.button} ${styles.resetButton}`} disabled={recoveryAction.busy} onClick={()=>void prepareReset(u)}>Réinitialiser mot de passe de {u.login}</button></div></td></tr>)}</tbody></table></div>
    {recoveryAction.error&&<p role="alert">{recoveryAction.error}</p>}
    {recovery&&<section><h3>Message de récupération</h3><p>Destinataire : {recovery.email}. Aucun courriel n’est envoyé automatiquement.</p><label className={s.field}>Message à copier<textarea rows={10} readOnly value={message}/></label><button type="button" className={s.button} onClick={()=>void copyMessage()}>Copier le message</button>{copyError&&<p role="alert">{copyError}</p>}</section>}
    {action.error&&<p role="alert">{action.error}</p>}
    {selected&&<><form key={`${selected.id}-${selected.roleId}`} className={s.form} onSubmit={save}><h3>Accès de {selected.login}</h3><label className={s.field}>Nouveau rôle<select name="roleId" defaultValue={selected.roleId}>{ACCESS_ROLES.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label><label className={s.field}>Motif du changement<textarea name="reason" required maxLength={500}/></label><button className={s.button} disabled={action.busy}>Confirmer le changement de rôle</button></form>
      <h3>Historique des accès de {selected.login}</h3>{history.isLoading&&<p role="status">Chargement de l’historique…</p>}{history.isError&&<p role="alert">Impossible de charger l’historique. <button className={s.button} onClick={()=>void history.refetch()}>Réessayer</button></p>}{history.data?.entries.length===0&&<p>Aucun changement de rôle enregistré.</p>}<ul>{history.data?.entries.map(e=><li key={e.id}>{dateTime(e.createdAt)} · {e.actor.login} · {roleName(e.previousRoleId)} → {roleName(e.roleId)} · {e.reason}</li>)}</ul>
    </>}
  </section>
}
