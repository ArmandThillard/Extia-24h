import type { FastifyRequest, FastifyReply } from 'fastify'
import { getGlobalLeaderboard, getTopGamesByScore, getFilteredLeaderboard, retrieveLeaderBoardById } from '../services/leaderboard.service.js'
import type { JWTPayload } from '@extia-gaming/shared'
import {getPersonalSessions} from '../services/leaderboard.service.js'
import {honorProgress} from '../services/honor.service.js'

export async function globalLeaderboard(
  request: FastifyRequest<{ Querystring: { limit?: string } }>,
  reply: FastifyReply,
) {
  const parsed = parseInt(request.query.limit ?? '20', 10)
  const limit = Math.min(isNaN(parsed) ? 20 : parsed, 100)
  const rankings = await getGlobalLeaderboard(limit)
  return reply.send({ rankings })
}

export async function filteredLeaderboard(
  request: FastifyRequest<{ Querystring: { groupId?: string; gameId?: string; gameTypeId?: string; team?: string; limit?: string; all?: string } }>,
  reply: FastifyReply,
) {
  const { gameId, gameTypeId, team, groupId, limit, all } = request.query
  if (groupId !== undefined && (!/^[1-9]\d*$/.test(groupId) || !Number.isSafeInteger(Number(groupId)) || Number(groupId) > 2147483647)) return reply.code(400).send({error:'Invalid group id',statusCode:400})
  if (all !== undefined && all !== 'true' && all !== 'false') return reply.code(400).send({error:'Invalid all parameter',statusCode:400})
  const parsedLimit = all === 'true' ? null : Math.min(parseInt(limit ?? '100', 10) || 100, 200)
  const rankings = await getFilteredLeaderboard({
    groupId: groupId ? Number(groupId) : undefined,
    gameId: gameId ? parseInt(gameId, 10) : undefined,
    gameTypeId: gameTypeId ? parseInt(gameTypeId, 10) : undefined,
    team: team === 'true' ? true : team === 'false' ? false : undefined,
    limit: parsedLimit,
  })
  return reply.send({ rankings })
}

export async function topGames(
  request: FastifyRequest<{ Querystring: { limit?: string } }>,
  reply: FastifyReply,
) {
  const parsed = parseInt(request.query.limit ?? '5', 10)
  const limit = Math.min(isNaN(parsed) ? 5 : parsed, 20)
  const games = await getTopGamesByScore(limit)
  return reply.send({ games })
}

export async function getLeaderboardByUserId(
    request: FastifyRequest,
    reply: FastifyReply,
) {
  const userId = (request.user as JWTPayload).sub
  const {page = '1'} = request.query as {page?: string}
  if (typeof page !== 'string' || !/^[1-9]\d*$/.test(page) || Number(page) > 100000) {
    return reply.code(400).send({error: 'Invalid page', statusCode: 400})
  }
  const ranking = await retrieveLeaderBoardById(userId)
  if (!ranking) return reply.code(404).send({error: 'User not found', statusCode: 404})
  const history = await getPersonalSessions(userId, Number(page))
  return reply.send({ranking, ...history})
}

export async function getPersonalHonorProgress(request: FastifyRequest, reply: FastifyReply) {
  const userId = (request.user as JWTPayload).sub
  return reply.send({honor: await honorProgress(userId)})
}
