import { beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify from 'fastify'
import { authRoutes } from '../src/routes/auth.js'
import { resetPassword } from '../src/services/password-recovery.service.js'

vi.mock('../src/lib/prisma.js',()=>({prisma:{}}))
vi.mock('../src/services/password-recovery.service.js',()=>({resetPassword:vi.fn()}))
beforeEach(()=>vi.resetAllMocks())

describe('password reset route',()=>{
  it('does not consume a token on GET and validates input before submission',async()=>{
    const app=Fastify();await app.register(authRoutes);await app.ready()
    expect((await app.inject({url:'/auth/password-reset'})).statusCode).toBe(404)
    const invalid=await app.inject({method:'POST',url:'/auth/password-reset',payload:{token:'a'.repeat(64),password:'short'}})
    expect(invalid.statusCode).toBe(400)
    expect(resetPassword).not.toHaveBeenCalled()
    await app.close()
  })
  it('submits a valid token and password without caching the result',async()=>{
    vi.mocked(resetPassword).mockResolvedValue('success')
    const app=Fastify();await app.register(authRoutes);await app.ready()
    const token='a'.repeat(64)
    const response=await app.inject({method:'POST',url:'/auth/password-reset',payload:{token,password:'new-password'}})
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ok:true})
    expect(response.headers['cache-control']).toBe('no-store')
    expect(resetPassword).toHaveBeenCalledWith(token,'new-password')
    await app.close()
  })
  it.each([['used','PASSWORD_RESET_USED'],['expired','PASSWORD_RESET_EXPIRED'],['invalid','PASSWORD_RESET_INVALID']] as const)('reports %s without identifying an account',async(status,code)=>{
    vi.mocked(resetPassword).mockResolvedValue(status)
    const app=Fastify();await app.register(authRoutes);await app.ready()
    const response=await app.inject({method:'POST',url:'/auth/password-reset',payload:{token:'a'.repeat(64),password:'new-password'}})
    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({error:'Impossible de réinitialiser le mot de passe.',code})
    await app.close()
  })
})
