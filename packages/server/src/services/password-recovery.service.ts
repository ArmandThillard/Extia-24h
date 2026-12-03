import { createHash, randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { EventError, eventTransaction } from './event-scoring.service.js'

export async function createPasswordRecovery(actorId: number, userId: number, expectedEmail: string) {
  return eventTransaction(async tx => {
    const actor = await tx.user.findUnique({ where: { id: actorId }, select: { roleId: true } })
    if (actor?.roleId !== 2) throw new EventError('Droits administrateur requis', 403)

    const user = await tx.user.findUnique({ where: { id: userId }, select: { email: true } })
    if (!user || user.email !== expectedEmail) {
      throw new EventError('Compte indisponible ou adresse modifiée. Actualisez la liste et vérifiez la demande.', 409)
    }

    const token = randomBytes(32).toString('hex')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    const createdAt = new Date()
    const expiresAt = new Date(createdAt.getTime() + 30 * 60 * 1000)
    await tx.passwordRecovery.upsert({
      where: { userId },
      create: { userId, tokenHash, createdAt, expiresAt },
      update: { tokenHash, createdAt, expiresAt, usedAt: null },
    })
    await tx.passwordRecoveryAudit.create({ data: { actorId, userId } })
    return { token, email: user.email, expiresAt: expiresAt.toISOString() }
  })
}

export async function resetPassword(token: string, password: string): Promise<'success' | 'used' | 'expired' | 'invalid'> {
  const tokenHash = createHash('sha256').update(token).digest('hex')
  const passwordHash = await bcrypt.hash(password, 12)
  return eventTransaction(async tx => {
    const consumed = await tx.$queryRaw<Array<{userId:number}>>`
      UPDATE "PasswordRecovery" SET "usedAt" = (clock_timestamp() AT TIME ZONE 'UTC')
      WHERE "tokenHash" = ${tokenHash} AND "usedAt" IS NULL AND "expiresAt" > (clock_timestamp() AT TIME ZONE 'UTC')
      RETURNING "userId"
    `
    if (consumed.length !== 1) {
      const status = await tx.$queryRaw<Array<{status:'used'|'expired'|'invalid'}>>`
        SELECT CASE
          WHEN "usedAt" IS NOT NULL THEN 'used'
          WHEN "expiresAt" <= (clock_timestamp() AT TIME ZONE 'UTC') THEN 'expired'
          ELSE 'invalid'
        END AS status
        FROM "PasswordRecovery" WHERE "tokenHash" = ${tokenHash}
      `
      return status[0]?.status ?? 'invalid'
    }
    await tx.user.update({ where: { id: consumed[0].userId }, data: { password: passwordHash, sessionVersion: { increment: 1 } } })
    await tx.refreshToken.deleteMany({ where: { userId: consumed[0].userId } })
    return 'success'
  })
}
