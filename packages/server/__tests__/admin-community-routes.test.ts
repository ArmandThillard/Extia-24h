import {beforeEach,describe,expect,it,vi} from 'vitest'
import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import jwt from '@fastify/jwt'
import csrfPlugin from '../src/plugins/csrf.js'
import rateLimitPlugin from '../src/plugins/rateLimit.js'
import {communityRoutes} from '../src/routes/community.js'
import {createPasswordRecovery} from '../src/services/password-recovery.service.js'
import {deleteAccessUser} from '../src/services/access.service.js'
const db=vi.hoisted(()=>({user:{findUnique:vi.fn(),findMany:vi.fn()},groupPoint:{create:vi.fn()},$queryRaw:vi.fn()}))
vi.mock('../src/lib/prisma.js',()=>({prisma:db}))
vi.mock('../src/services/password-recovery.service.js',()=>({createPasswordRecovery:vi.fn()}))
vi.mock('../src/services/access.service.js',async original=>({...await original<typeof import('../src/services/access.service.js')>(),deleteAccessUser:vi.fn()}))
async function app() {
  const f=Fastify();await f.register(cookie,{secret:'local-tests-only-secret-at-least-32-chars'});await f.register(jwt,{secret:'local-tests-only-secret-at-least-32-chars'});await f.register(csrfPlugin);await f.register(rateLimitPlugin);await f.register(communityRoutes);await f.ready();return f
}
beforeEach(()=>{vi.resetAllMocks();db.user.findUnique.mockResolvedValue({id:1,email:'admin@example.invalid',roleId:2,sessionVersion:0});vi.mocked(createPasswordRecovery).mockResolvedValue({token:'a'.repeat(64),email:'alice@example.invalid',expiresAt:'2030-01-01T10:30:00.000Z'})})
describe('admin routes protect operational identities',()=>{
  it('requires an administrator and CSRF token before creating a recovery',async()=>{
    const f=await app(),token=f.jwt.sign({sub:1,email:'admin@example.invalid',roleId:2})
    const request={method:'POST' as const,url:'/api/admin/access/users/2/password-recovery',payload:{expectedEmail:'alice@example.invalid'}}
    expect((await f.inject(request)).statusCode).toBe(401)
    expect((await f.inject({...request,cookies:{access_token:token}})).statusCode).toBe(403)
    db.user.findUnique.mockResolvedValueOnce({id:1,email:'user@example.invalid',roleId:1,sessionVersion:0})
    expect((await f.inject({...request,cookies:{access_token:token}})).statusCode).toBe(403)
    const csrf=await f.inject({url:'/api/admin/access/recovery-csrf',cookies:{access_token:token}})
    const secret=csrf.cookies.find(c=>c.name==='_csrf')?.value
    expect(secret).toBeDefined()
    const result=await f.inject({...request,cookies:{access_token:token,_csrf:secret!},headers:{'x-csrf-token':csrf.json().token}})
    expect(result.statusCode).toBe(200)
    expect(result.headers['cache-control']).toBe('no-store')
    expect(result.json().email).toBe('alice@example.invalid')
    await f.close()
  })
  it('requires administrator authorization and CSRF before deleting a user',async()=>{
    const f=await app(),token=f.jwt.sign({sub:1,email:'admin@example.invalid',roleId:2})
    const request={method:'DELETE' as const,url:'/api/admin/access/users/2'}
    expect((await f.inject(request)).statusCode).toBe(401)
    expect((await f.inject({...request,cookies:{access_token:token}})).statusCode).toBe(403)
    db.user.findUnique.mockResolvedValueOnce({id:1,email:'user@example.invalid',roleId:1,sessionVersion:0})
    expect((await f.inject({...request,cookies:{access_token:token}})).statusCode).toBe(403)
    expect(deleteAccessUser).not.toHaveBeenCalled()
    const csrf=await f.inject({url:'/api/admin/access/recovery-csrf',cookies:{access_token:token}})
    const secret=csrf.cookies.find(c=>c.name==='_csrf')?.value
    expect(secret).toBeDefined();vi.mocked(deleteAccessUser).mockResolvedValue({ok:true})
    const result=await f.inject({...request,cookies:{access_token:token,_csrf:secret!},headers:{'x-csrf-token':csrf.json().token}})
    expect(result.statusCode).toBe(200);expect(deleteAccessUser).toHaveBeenCalledWith(1,2)
    await f.close()
  })
  it('rejects anonymous users and non-admins before reading any account list or export',async()=>{
    const f=await app(),adminToken=f.jwt.sign({sub:1,email:'stale@example.invalid',roleId:2})
    const urls=['/api/admin/access/users','/api/admin/access/users/2/history','/api/admin/organizer-participants','/api/admin/organizer-participants/export/xlsx','/api/admin/organizer-participants/export/csv','/api/admin/groups/7/members']
    for(const url of urls)expect((await f.inject({url})).statusCode).toBe(401)
    db.user.findUnique.mockResolvedValue({id:1,email:'user@example.invalid',roleId:1,sessionVersion:0})
    for(const url of urls)expect((await f.inject({url,cookies:{access_token:adminToken}})).statusCode).toBe(403)
    expect(db.user.findMany).not.toHaveBeenCalled();expect(db.$queryRaw).not.toHaveBeenCalled();await f.close()
  })
  it('returns redacted list and CSV for all accounts behind admin authentication',async()=>{
    const f=await app(),token=f.jwt.sign({sub:1,email:'admin@example.invalid',roleId:2})
    db.user.findMany.mockResolvedValue([{id:2,login:'Joueur',firstname:'SECRET-FIRST',lastname:'SECRET-LAST',statisticsConsent:false,statisticsConsentVersion:'2026-10-16',statisticsConsentUpdatedAt:new Date(),group:null}])
    const list=await f.inject({url:'/api/admin/organizer-participants',cookies:{access_token:token}})
    expect(list.statusCode).toBe(200);expect(list.json().participants).toHaveLength(1);expect(list.body).not.toContain('SECRET');expect(list.headers['cache-control']).toBe('no-store')
    const csv=await f.inject({url:'/api/admin/organizer-participants/export/csv?search=Joueur&groupId=none',cookies:{access_token:token}})
    expect(csv.statusCode).toBe(200);expect(csv.body.charCodeAt(0)).toBe(0xFEFF);expect(csv.body).toContain('"Pseudo";"Prénom";"Nom";"Groupe";"Catégorie"');expect(csv.body).toContain('"Joueur";"";"";"Sans groupe";""');expect(csv.body).not.toContain('SECRET');expect(csv.headers['content-disposition']).toContain('.csv')
    expect(db.user.findMany).toHaveBeenLastCalledWith(expect.objectContaining({where:{login:{contains:'Joueur',mode:'insensitive'},groupId:null}}));await f.close()
  })
  it('validates category/filter/role boundaries before writes',async()=>{
    const f=await app(),token=f.jwt.sign({sub:1,email:'admin@example.invalid',roleId:2})
    for(const url of ['/api/admin/organizer-participants?kind=INVALID','/api/admin/organizer-participants?groupId=-1','/api/admin/organizer-participants/export/json'])expect((await f.inject({url,cookies:{access_token:token}})).statusCode).toBe(400)
    expect((await f.inject({method:'PUT',url:'/api/admin/access/users/2/role',cookies:{access_token:token},payload:{roleId:4,reason:'test'}})).statusCode).toBe(400);expect(db.user.findMany).not.toHaveBeenCalled();await f.close()
  })
  it('rounds positive group gains upward and retains negative corrections',async()=>{
    const f=await app(),token=f.jwt.sign({sub:1,email:'admin@example.invalid',roleId:2});db.groupPoint.create.mockImplementation(async({data})=>data)
    for(const [input,stored] of [[0.2,1],[4.1,5],[-0.2,-0.2]]){
      const r=await f.inject({method:'POST',url:'/api/admin/groups/7/points',cookies:{access_token:token},payload:{points:input,reason:'Correction test'}})
      expect(r.statusCode).toBe(200);expect(r.json().entry.points).toBe(stored)
    }
    await f.close()
  })
})
