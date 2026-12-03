import { beforeEach, describe, expect, it, vi } from 'vitest'

const queryRaw = vi.hoisted(() => vi.fn())
vi.mock('../src/lib/prisma.js', () => ({ prisma: { $queryRaw: queryRaw } }))

import { getFilteredLeaderboard, getGlobalLeaderboard } from '../src/services/leaderboard.service.js'

describe('Classement complet', () => {
  beforeEach(() => {
    queryRaw.mockReset()
    queryRaw.mockResolvedValue(Array.from({ length: 301 }, (_, i) => ({
      userId: i + 1, login: `player${i + 1}`, totalScore: 0n, gameCount: 1n,
    })))
  })

  it.each([
    ['global', () => getFilteredLeaderboard({ limit: null })],
    ['groupe', () => getFilteredLeaderboard({ groupId: 3, limit: null })],
    ['filtré', () => getFilteredLeaderboard({ groupId: 3, gameId: 4, team: false, limit: null })],
  ])('retourne plus de 300 joueurs sans limite SQL : %s', async (_label, getRanking) => {
    const rankings = await getRanking()
    expect(rankings).toHaveLength(301)
    expect(rankings[300]).toMatchObject({ rank: 301, userId: 301 })
    const query = queryRaw.mock.calls[0][0]
    expect(query.text).not.toMatch(/\bLIMIT\b/)
    expect(query.text).toContain('ORDER BY "totalScore" DESC, "userId" ASC')
  })

  it('conserve la limite des appels existants', async () => {
    await getGlobalLeaderboard(20)
    const query = queryRaw.mock.calls[0][0]
    expect(query.text).toMatch(/\bLIMIT\b/)
    expect(query.values).toContain(20)
  })
})
