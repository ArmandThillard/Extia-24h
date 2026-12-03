import { describe, it, expect, vi, beforeEach } from 'vitest'
import { buildApp } from '../src/app.js'

vi.mock('@prisma/client', () => {
  const mockPrisma = {
    user: {findUnique: vi.fn().mockResolvedValue({id: 7, email: 'alice@test.fr', roleId: 1})},
    $queryRaw: vi.fn(), gameSession: {findMany: vi.fn().mockResolvedValue([])},
    userGame: {aggregate: vi.fn()}, eventAward: {aggregate: vi.fn()}, pointBonus: {aggregate: vi.fn()},
    siteSettings: {findUnique: vi.fn()},
  }
  // Prisma.sql is a tagged template literal used in the service — mock it as a passthrough
  const Prisma = {
    sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({ strings, values }),
  }
  return { PrismaClient: vi.fn(() => mockPrisma), Prisma }
})

describe('GET /api/leaderboard', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('returns 200 with rankings array', async () => {
    const { PrismaClient } = await import('@prisma/client')
    const mockPrisma = new (PrismaClient as any)()
    mockPrisma.$queryRaw.mockResolvedValue([
      { userId: 1, login: 'player1', firstname: 'Alice', lastname: 'Doe', totalScore: BigInt(300) },
    ])

    const app = await buildApp({ logger: false })
    await app.ready()
    const res = await app.inject({ method: 'GET', url: '/api/leaderboard' })
    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(Array.isArray(body.rankings)).toBe(true)
    await app.close()
  })

  it('accepts limit query param', async () => {
    const { PrismaClient } = await import('@prisma/client')
    const mockPrisma = new (PrismaClient as any)()
    mockPrisma.$queryRaw.mockResolvedValue([])

    const app = await buildApp({ logger: false })
    await app.ready()
    const res = await app.inject({ method: 'GET', url: '/api/leaderboard?limit=5' })
    expect(res.statusCode).toBe(200)
    await app.close()
  })
})

describe('GET /api/leaderboard/me', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('requires authentication', async () => {
    const { PrismaClient } = await import('@prisma/client')
    const db = new (PrismaClient as any)()
    const app = await buildApp({logger: false})
    try {
      const res = await app.inject({method: 'GET', url: '/api/leaderboard/me'})
      expect(res.statusCode).toBe(401)
      expect(db.$queryRaw).not.toHaveBeenCalled()
    } finally { await app.close() }
  })

  it.each([0, 300])('returns only the authenticated user with score %s and their global rank', async (score) => {
    const { PrismaClient } = await import('@prisma/client')
    const db = new (PrismaClient as any)()
    db.$queryRaw.mockResolvedValue([
      {rank: 150n, userId: 7, login: 'alice', firstname: 'Alice', lastname: 'Doe', totalScore: BigInt(score)},
    ])
    const app = await buildApp({logger: false})
    try {
      await app.ready()
      const token = app.jwt.sign({sub: 7, email: 'alice@test.fr', roleId: 1})
      const res = await app.inject({method: 'GET', url: '/api/leaderboard/me?userId=8&limit=1',
        cookies: {access_token: token}})
      expect(res.statusCode).toBe(200)
      expect(res.json()).toMatchObject({ranking: {
        rank: 150, userId: 7, login: 'alice', totalScore: score,
      }})
      const query = db.$queryRaw.mock.calls[0][0]
      expect(query.values.at(-1)).toBe(7)
      expect(query.strings.join('')).toContain('ROW_NUMBER()')
      expect(query.strings.join('')).not.toContain('LIMIT')
    } finally { await app.close() }
  })

  it('returns 401 when the authenticated user no longer exists', async () => {
    const { PrismaClient } = await import('@prisma/client')
    const db = new (PrismaClient as any)()
    db.$queryRaw.mockResolvedValue([])
    db.user.findUnique.mockResolvedValueOnce(null)
    const app = await buildApp({logger: false})
    try {
      await app.ready()
      const token = app.jwt.sign({sub: 7, email: 'alice@test.fr', roleId: 1})
      const res = await app.inject({method: 'GET', url: '/api/leaderboard/me', cookies: {access_token: token}})
      expect(res.statusCode).toBe(401)
      expect(db.$queryRaw).not.toHaveBeenCalled()
    } finally { await app.close() }
  })
})

describe('GET /api/leaderboard/me/honor', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('requires authentication', async () => {
    const { PrismaClient } = await import('@prisma/client')
    const db = new (PrismaClient as any)()
    const app = await buildApp({logger: false})
    try {
      expect((await app.inject({method: 'GET', url: '/api/leaderboard/me/honor'})).statusCode).toBe(401)
      expect(db.userGame.aggregate).not.toHaveBeenCalled()
    } finally { await app.close() }
  })

  it('returns the authenticated user’s progress at an exact threshold', async () => {
    const { PrismaClient } = await import('@prisma/client')
    const db = new (PrismaClient as any)()
    db.userGame.aggregate.mockResolvedValue({_sum: {score: 4}})
    db.eventAward.aggregate.mockResolvedValue({_sum: {points: 3}})
    db.pointBonus.aggregate.mockResolvedValue({_sum: {points: 3}})
    db.siteSettings.findUnique.mockResolvedValue({honorTiers: [{name: 'Argent', points: 50}, {name: 'Bronze', points: 10}]})
    const app = await buildApp({logger: false})
    try {
      await app.ready()
      const token = app.jwt.sign({sub: 7, email: 'alice@test.fr', roleId: 1})
      const res = await app.inject({method: 'GET', url: '/api/leaderboard/me/honor?userId=8', cookies: {access_token: token}})
      expect(res.statusCode).toBe(200)
      expect(res.json()).toEqual({honor: {totalPoints: 10, current: {name: 'Bronze', points: 10}, next: {name: 'Argent', points: 50}, remaining: 40}})
      expect(db.userGame.aggregate).toHaveBeenCalledWith({where: {userId: 7}, _sum: {score: true}})
      expect(db.eventAward.aggregate).toHaveBeenCalledWith({where: {userId: 7}, _sum: {points: true}})
      expect(db.pointBonus.aggregate).toHaveBeenCalledWith({where: {userId: 7}, _sum: {points: true}})
    } finally { await app.close() }
  })
})

describe('GET /api/leaderboard/top-games', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('returns 200 with games array', async () => {
    const { PrismaClient } = await import('@prisma/client')
    const mockPrisma = new (PrismaClient as any)()
    mockPrisma.$queryRaw.mockResolvedValue([
      { videoGameId: 1, nom: 'Rocket League', imageUrl: null, totalScore: BigInt(500) },
    ])

    const app = await buildApp({ logger: false })
    await app.ready()
    const res = await app.inject({ method: 'GET', url: '/api/leaderboard/top-games' })
    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(Array.isArray(body.games)).toBe(true)
    await app.close()
  })
})
