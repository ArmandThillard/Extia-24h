import { z } from 'zod'

export default function SupportContact() {
  const email = z.string().email().safeParse(import.meta.env.VITE_SUPPORT_EMAIL?.trim())
  return email.success ? (
    <>contactez le support à <a href={`mailto:${encodeURIComponent(email.data).replace('%40', '@')}`}>{email.data}</a></>
  ) : (
    <>contactez l’organisation : l’adresse du support n’est pas configurée</>
  )
}
