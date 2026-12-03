import { useQuery } from '@tanstack/react-query'
import { api } from '../services/api.ts'
import type { LeaderboardEntry, GameScoreSummary, HonorProgress } from '@extia-gaming/shared'
import type {PersonalSessionPage} from '@extia-gaming/shared'

export interface RankedEntry extends LeaderboardEntry {
  rank: number
}

export function usePersonalLeaderboard(userId?: number, page = 1) {
  return useQuery({
    queryKey: ['leaderboard', 'me', userId, page],
    enabled: userId !== undefined,
    queryFn: async () => {
      const res = await api.get<PersonalSessionPage & {ranking: RankedEntry}>(`/api/leaderboard/me?page=${page}`)
      return res.data
    },
  })
}

export function usePersonalHonorProgress(userId?: number) {
  return useQuery({
    queryKey: ['leaderboard', 'me', 'honor', userId],
    enabled: userId !== undefined,
    queryFn: async () => {
      const res = await api.get<{honor: HonorProgress}>('/api/leaderboard/me/honor')
      return res.data.honor
    },
  })
}

export interface FilteredRankedEntry extends RankedEntry {
  gameCount: number
}

export function useGlobalLeaderboard(limit = 20) {
  return useQuery({
    queryKey: ['leaderboard', limit],
    queryFn: async () => {
      const res = await api.get<{ rankings: RankedEntry[] }>(`/api/leaderboard?limit=${limit}`)
      return res.data.rankings
    },
  })
}

export function useFilteredLeaderboard(filters: {
  groupId?: number
  gameId?: number
  gameTypeId?: number
  team?: boolean
}) {
  return useQuery({
    queryKey: ['leaderboard', 'players', filters],
    queryFn: async () => {
      const params = new URLSearchParams({ all: 'true' })
      if (filters.groupId !== undefined) params.set('groupId', String(filters.groupId))
      if (filters.gameId !== undefined) params.set('gameId', String(filters.gameId))
      if (filters.gameTypeId !== undefined) params.set('gameTypeId', String(filters.gameTypeId))
      if (filters.team !== undefined) params.set('team', String(filters.team))
      const res = await api.get<{ rankings: (RankedEntry | FilteredRankedEntry)[] }>(`/api/leaderboard/players?${params}`)
      return res.data.rankings
    },
  })
}

export function useTopGames(limit = 5) {
  return useQuery({
    queryKey: ['leaderboard', 'top-games', limit],
    queryFn: async () => {
      const res = await api.get<{ games: GameScoreSummary[] }>(`/api/leaderboard/top-games?limit=${limit}`)
      return res.data.games
    },
  })
}
