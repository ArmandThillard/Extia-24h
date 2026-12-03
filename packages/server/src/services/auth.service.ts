import { prisma } from '../lib/prisma.js'
import bcrypt from 'bcryptjs'
import crypto from 'node:crypto'
import type { LoginInput, RegisterInput } from '@extia-gaming/shared'
import { eventTransaction } from './event-scoring.service.js'
import { claimBeforeParticipants, lockBeforeParticipants } from './before.service.js'

type RegisterData = Omit<RegisterInput, 'termsAccepted' | 'adultConfirmed'>

export async function registerUser(input: RegisterData) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } })
  if (existing) throw new Error('EMAIL_TAKEN')

  if(input.groupId && !await prisma.organizationGroup.findFirst({where:{id:input.groupId,active:true}})) throw new Error('GROUP_NOT_FOUND')
  const hashedPassword = await bcrypt.hash(input.password, 12)

  const user = await eventTransaction(async tx => {
    await lockBeforeParticipants(tx)
    if (await tx.user.findUnique({where:{email:input.email}})) throw new Error('EMAIL_TAKEN')
    const created = await tx.user.create({
    data: {
      login: input.login,
      email: input.email,
      password: hashedPassword,
      firstname: input.firstname,
      lastname: input.lastname,
      intern: input.intern,
      roleId: 1,
      termsAcceptedAt: new Date(),
      adultConfirmedAt: new Date(),
      termsVersion: '2026-10-16',
      statisticsConsent: input.statisticsConsent,
      statisticsConsentUpdatedAt: new Date(),
      statisticsConsentVersion: '2026-10-16',
      groupId: input.groupId ?? null,
    },
    include: { role: true },
    })
    await claimBeforeParticipants(tx,created)
    return created
  })

  const { password: _, ...userPublic } = user
  return userPublic
}

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: { role: true },
  })
  if (!user) throw new Error('INVALID_CREDENTIALS')

  const valid = await bcrypt.compare(input.password, user.password)
  if (!valid) throw new Error('INVALID_CREDENTIALS')

  const { password: _, ...userPublic } = user
  return userPublic
}

export async function createRefreshToken(userId: number, sessionVersion: number): Promise<string> {
  return eventTransaction(async tx => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { sessionVersion: true } })
    if (!user || user.sessionVersion !== sessionVersion) throw new Error('INVALID_CREDENTIALS')
    const token = crypto.randomBytes(64).toString('hex')
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    await tx.refreshToken.create({ data: { token, userId, expiresAt } })
    return token
  })
}

export async function rotateRefreshToken(oldToken: string) {
  return eventTransaction(async tx => {
    const record = await tx.refreshToken.findUnique({
      where: { token: oldToken },
      include: { user: { include: { role: true } } },
    })
    if (!record || record.expiresAt <= new Date()) {
      throw new Error('INVALID_REFRESH_TOKEN')
    }
    await tx.refreshToken.delete({ where: { token: oldToken } })
    const newToken = crypto.randomBytes(64).toString('hex')
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    await tx.refreshToken.create({ data: { token: newToken, userId: record.userId, expiresAt } })
    const { password: _, ...userPublic } = record.user
    return { user: userPublic, newToken }
  })
}

export async function revokeRefreshToken(token: string) {
  await prisma.refreshToken
    .delete({ where: { token } })
    .catch(() => {/* already gone — ignore */})
}
