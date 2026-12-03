import { createHash } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import bcrypt from 'bcryptjs'
import { createPasswordRecovery, resetPassword } from '../src/services/password-recovery.service.js'
import { createRefreshToken, rotateRefreshToken } from '../src/services/auth.service.js'

const db=vi.hoisted(()=>({
  user:{findUnique:vi.fn(),update:vi.fn()},
  passwordRecovery:{upsert:vi.fn()},
  passwordRecoveryAudit:{create:vi.fn()},
  refreshToken:{deleteMany:vi.fn(),findUnique:vi.fn(),delete:vi.fn(),create:vi.fn()},
  $queryRaw:vi.fn(),
  $transaction:vi.fn(),
}))
vi.mock('../src/lib/prisma.js',()=>({prisma:db}))
beforeEach(()=>{
  vi.resetAllMocks()
  db.$transaction.mockImplementation(async work=>work(db))
  db.user.findUnique.mockImplementation(async({where}:{where:{id:number}})=>where.id===1?{roleId:2}:{email:'alice@example.invalid'})
})
describe('password reset',()=>{
  it('consumes the token and updates the password and sessions in one transaction',async()=>{
    db.$queryRaw.mockResolvedValue([{userId:2}])
    await expect(resetPassword('a'.repeat(64),'new-password')).resolves.toBe('success')
    const data=db.user.update.mock.calls[0][0].data
    expect(await bcrypt.compare('new-password',data.password)).toBe(true)
    expect(data.sessionVersion).toEqual({increment:1})
    expect(db.refreshToken.deleteMany).toHaveBeenCalledWith({where:{userId:2}})
    expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function),{isolationLevel:'Serializable'})
  })
  describe('session creation and rotation',()=>{
    it('rejects a login whose password was verified before the session version changed',async()=>{
      db.user.findUnique.mockResolvedValue({sessionVersion:1})
      await expect(createRefreshToken(2,0)).rejects.toThrow('INVALID_CREDENTIALS')
      expect(db.refreshToken.create).not.toHaveBeenCalled()
    })
    it('rotates a refresh token within a serializable transaction',async()=>{
      db.refreshToken.findUnique.mockResolvedValue({userId:2,expiresAt:new Date(Date.now()+60000),user:{id:2,password:'hash',sessionVersion:0}})
      await rotateRefreshToken('old-token')
      expect(db.refreshToken.delete).toHaveBeenCalledWith({where:{token:'old-token'}})
      expect(db.refreshToken.create).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({userId:2})}))
      expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function),{isolationLevel:'Serializable'})
    })
  })
  it('does not change password or sessions when no valid token is consumed',async()=>{
    db.$queryRaw.mockResolvedValue([])
    await expect(resetPassword('b'.repeat(64),'new-password')).resolves.toBe('invalid')
    expect(db.user.update).not.toHaveBeenCalled()
    expect(db.refreshToken.deleteMany).not.toHaveBeenCalled()
  })
  it.each(['used','expired'] as const)('reports a %s link without changing the account',async status=>{
    db.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{status}])
    await expect(resetPassword('b'.repeat(64),'new-password')).resolves.toBe(status)
    expect(db.user.update).not.toHaveBeenCalled()
    expect(db.refreshToken.deleteMany).not.toHaveBeenCalled()
  })
})
describe('password recovery creation',()=>{
  it('stores only the hash and audit, with a 30-minute expiry and replacement for the same account',async()=>{
    const result=await createPasswordRecovery(1,2,'alice@example.invalid')
    const args=db.passwordRecovery.upsert.mock.calls[0][0]
    expect(result.token).toMatch(/^[a-f0-9]{64}$/)
    expect(args.where).toEqual({userId:2})
    expect(args.create.tokenHash).toBe(createHash('sha256').update(result.token).digest('hex'))
    expect(args.update.tokenHash).toBe(args.create.tokenHash)
    expect(args.create.expiresAt.getTime()-args.create.createdAt.getTime()).toBe(30*60*1000)
    expect(result.expiresAt).toBe(args.create.expiresAt.toISOString())
    expect(db.passwordRecoveryAudit.create).toHaveBeenCalledWith({data:{actorId:1,userId:2}})
  })
  it('refuses a revoked administrator or a changed account address without writing',async()=>{
    db.user.findUnique.mockResolvedValueOnce({roleId:1})
    await expect(createPasswordRecovery(1,2,'alice@example.invalid')).rejects.toThrow('Droits administrateur requis')
    await expect(createPasswordRecovery(1,2,'outdated@example.invalid')).rejects.toThrow('adresse modifiée')
    expect(db.passwordRecovery.upsert).not.toHaveBeenCalled()
    expect(db.passwordRecoveryAudit.create).not.toHaveBeenCalled()
  })
})
