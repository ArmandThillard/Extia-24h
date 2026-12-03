import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { serializerCompiler, validatorCompiler, ZodTypeProvider } from 'fastify-type-provider-zod'
import { RegisterSchema, LoginSchema, PasswordResetSchema } from '@extia-gaming/shared'
import { register, login, refresh, logout } from '../controllers/auth.controller.js'
import { authenticate } from '../hooks/authenticate.js'
import { prisma } from '../lib/prisma.js'
import { resetPassword } from '../services/password-recovery.service.js'

export async function authRoutes(fastify: FastifyInstance) {
  fastify.setValidatorCompiler(validatorCompiler)
  fastify.setSerializerCompiler(serializerCompiler)

  const f = fastify.withTypeProvider<ZodTypeProvider>()
  const authRateLimit = { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }

  f.post<RouteOf<typeof register>>('/auth/register', { ...authRateLimit, schema: { body: RegisterSchema } }, register)
  f.post<RouteOf<typeof login>>('/auth/login', { ...authRateLimit, schema: { body: LoginSchema } }, login)
  f.post<RouteOf<typeof refresh>>('/auth/refresh', refresh)
  f.post<RouteOf<typeof logout>>('/auth/logout', logout)
  f.post('/auth/password-reset', { ...authRateLimit, schema: { body: PasswordResetSchema } }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store')
    const reset = await resetPassword(request.body.token, request.body.password)
    if (reset !== 'success') {
      const code = {used:'PASSWORD_RESET_USED',expired:'PASSWORD_RESET_EXPIRED',invalid:'PASSWORD_RESET_INVALID'}[reset]
      return reply.code(400).send({ error: 'Impossible de réinitialiser le mot de passe.', code })
    }
    return reply.send({ ok: true })
  })

  // Session restore
  f.get('/auth/me', { preHandler: [authenticate] }, async (request, reply) => {
    const user = await prisma.user.findUnique({
      where: { id: request.user.sub },
      include: { role: true },
    })
    if (!user) return reply.code(404).send({ error: 'User not found', statusCode: 404 })
    const { password: _, sessionVersion: _sessionVersion, ...userPublic } = user
    return reply.send({ user: userPublic })
  })
}

type RouteOf<T> = T extends (request: FastifyRequest<infer R>, reply: FastifyReply) => unknown ? R : never
