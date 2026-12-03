import { z } from 'zod'

export default function SupportContact({ informal = false }: { informal?: boolean }) {
  const email = z.string().email().safeParse(import.meta.env.VITE_SUPPORT_EMAIL?.trim())
  return email.success ? (
    <>{informal ? 'Écris à ' : 'contactez le support à '}<a href={`mailto:${encodeURIComponent(email.data).replace('%40', '@')}`}>{email.data}</a></>
  ) : (
    <>{informal ? 'Contacte l’organisation (l’adresse du support n’est pas configurée)' : 'contactez l’organisation : l’adresse du support n’est pas configurée'}</>
  )
}
