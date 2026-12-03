import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.js'
import { prisma } from '../src/lib/prisma.js'

describe('Classement complet en base', () => {
  it('retourne tous les joueurs et conserve l’ordre et les filtres', async () => {
    const prefix = `leaderboard-${randomUUID()}`
    const app = await buildApp({ logger: false })
    let groupId: number | undefined
    let gameId: number | undefined
    let gameTypeId: number | undefined
    try {
      groupId = (await prisma.organizationGroup.create({ data: { name: prefix } })).id
      gameId = (await prisma.videoGame.create({ data: { nom: prefix } })).id
      const createdGameTypeId = (await prisma.gameType.create({ data: {
        name: prefix, calculType: 'NUMBER', calculConfig: {}, win: 'test', team: false, videoGameId: gameId,
      } })).id
      gameTypeId = createdGameTypeId
      await prisma.user.createMany({ data: Array.from({ length: 301 }, (_, i) => ({
        login: `${prefix}-${i}`, email: `${prefix}-${i}@test.invalid`, password: 'test-only',
        firstname: 'Test', lastname: 'Player', roleId: 1, groupId,
      })) })
      const users = await prisma.user.findMany({ where: { groupId }, orderBy: { id: 'asc' }, select: { id: true } })
      await prisma.userGame.createMany({ data: users.map((user, i) => ({
        userId: user.id, gameTypeId: createdGameTypeId, score: i < 2 ? 10 : 1,
      })) })

      for (const filters of [`groupId=${groupId}`, `groupId=${groupId}&gameId=${gameId}&team=false`]) {
        const response = await app.inject({ url: `/api/leaderboard/players?all=true&${filters}` })
        expect(response.statusCode).toBe(200)
        const rankings = response.json().rankings
        expect(rankings).toHaveLength(301)
        expect(rankings.map((row: { userId: number }) => row.userId)).toEqual(users.map(user => user.id))
        expect(rankings[0]).toMatchObject({ rank: 1, totalScore: 10 })
        expect(rankings[1]).toMatchObject({ rank: 2, totalScore: 10 })
        expect(rankings[300]).toMatchObject({ rank: 301, totalScore: 1 })
      }

      const global = await app.inject({ url: '/api/leaderboard/players?all=true' })
      expect(global.statusCode).toBe(200)
      const globalIds = new Set(global.json().rankings.map((row: { userId: number }) => row.userId))
      expect(users.every(user => globalIds.has(user.id))).toBe(true)
      const top = await app.inject({ url: '/api/leaderboard?limit=20' })
      expect(top.statusCode).toBe(200)
      expect(top.json().rankings).toHaveLength(20)
    } finally {
      if (gameTypeId !== undefined) await prisma.userGame.deleteMany({ where: { gameTypeId } })
      if (groupId !== undefined) await prisma.user.deleteMany({ where: { groupId } })
      if (gameTypeId !== undefined) await prisma.gameType.delete({ where: { id: gameTypeId } })
      if (gameId !== undefined) await prisma.videoGame.delete({ where: { id: gameId } })
      if (groupId !== undefined) await prisma.organizationGroup.delete({ where: { id: groupId } })
      await app.close()
      await prisma.$disconnect()
    }
  }, 30000)
})
