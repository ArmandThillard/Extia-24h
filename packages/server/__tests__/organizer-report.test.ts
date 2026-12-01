import {beforeEach,describe,expect,it,vi} from 'vitest'
import ExcelJS from 'exceljs'
import {organizerParticipants,organizerSheet,workbookFromSheets,reportingData,exportWorkbook} from '../src/services/reporting.service.js'
const db=vi.hoisted(()=>({user:{findMany:vi.fn()},organizationGroup:{findMany:vi.fn()},gameSession:{findMany:vi.fn()},userGame:{findMany:vi.fn()},pointBonus:{findMany:vi.fn()},eventAward:{findMany:vi.fn()},groupPoint:{findMany:vi.fn()},event:{findMany:vi.fn()},userEvent:{findMany:vi.fn()},videoGame:{findMany:vi.fn()},gameType:{findMany:vi.fn()},siteSettings:{findUnique:vi.fn()},$transaction:vi.fn()}))
vi.mock('../src/lib/prisma.js',()=>({prisma:db}))
const person=(id:number,statisticsConsent:boolean,statisticsConsentVersion:string|null='2026-10-16',statisticsConsentUpdatedAt:Date|null=new Date())=>({id,login:`Pseudo-${id}`,firstname:`PrenomSecret-${id}`,lastname:`NomSecret-${id}`,statisticsConsent,statisticsConsentVersion,statisticsConsentUpdatedAt,group:{id:7,name:'Campus',kind:'STUDENT'}})
beforeEach(()=>{vi.resetAllMocks();db.$transaction.mockImplementation(async work=>work(db))})
describe('organizer list privacy',()=>{
  it('includes every account but blanks both name fields without current consent',async()=>{
    db.user.findMany.mockResolvedValue([person(1,true),person(2,false),person(3,true,'old'),person(4,true,null),person(5,true,'2026-10-16',null)])
    const rows=await organizerParticipants();expect(rows).toHaveLength(5);expect(rows[0]).toMatchObject({firstname:'PrenomSecret-1',lastname:'NomSecret-1',category:'Etudiant'})
    for(const row of rows.slice(1)){expect(row.firstname).toBe('');expect(row.lastname).toBe('')}
    const output=JSON.stringify(rows);expect(output).not.toContain('NomSecret-2');expect(output).not.toContain('NomSecret-3');expect(output).not.toContain('NomSecret-4');expect(output).not.toContain('NomSecret-5');expect(output).not.toContain('statisticsConsent')
    expect(db.user.findMany.mock.calls[0][0].where).toEqual({});expect(db.user.findMany.mock.calls[0][0].select).not.toHaveProperty('email');expect(db.user.findMany.mock.calls[0][0].select).not.toHaveProperty('password')
  })
  it('takes withdrawal into account on the next request',async()=>{
    db.user.findMany.mockResolvedValueOnce([person(1,true)]).mockResolvedValueOnce([person(1,false)])
    expect((await organizerParticipants())[0].firstname).toBe('PrenomSecret-1');expect((await organizerParticipants())[0].firstname).toBe('')
  })
  it('applies the same pseudo, group and category selection to the server list/export',async()=>{
    db.user.findMany.mockResolvedValue([]);await organizerSheet({search:'Pseudo',groupId:7,kind:'STUDENT'})
    expect(db.user.findMany).toHaveBeenCalledWith(expect.objectContaining({where:{login:{contains:'Pseudo',mode:'insensitive'},groupId:7,group:{kind:'STUDENT'}}}))
    await organizerParticipants({groupId:'none'});expect(db.user.findMany).toHaveBeenLastCalledWith(expect.objectContaining({where:{groupId:null}}))
  })
  it('writes a filterable workbook with empty cells, accents and literal spreadsheet strings',async()=>{
    db.user.findMany.mockResolvedValue([{...person(1,true),login:'=HYPERLINK("https://example.invalid")',firstname:'Élodie'},person(2,false)])
    const sheet=await organizerSheet(),wb=new ExcelJS.Workbook();await wb.xlsx.load(await workbookFromSheets([sheet]))
    const ws=wb.getWorksheet('Liste organisateurs')!;expect(ws.getRow(1).values).toEqual([undefined,'Pseudo','Prénom','Nom','Groupe','Catégorie'])
    ws.getRow(1).eachCell(cell=>{expect(cell.font).toMatchObject({bold:true,color:{argb:'FFFFFFFF'}});expect(cell.fill).toEqual({type:'pattern',pattern:'solid',fgColor:{argb:'FF4472C4'}})})
    expect(ws.getCell('A2').value).toBe('=HYPERLINK("https://example.invalid")');expect(ws.getCell('B2').value).toBe('Élodie');expect(ws.getCell('B3').value??'').toBe('');expect(ws.getCell('C3').value??'').toBe('');expect(ws.autoFilter).toBe('A1:E3')
    expect(ws.views[0]).toMatchObject({state:'frozen',ySplit:1});expect(JSON.stringify(ws.model)).not.toContain('NomSecret-2')
  })
  it('keeps headers readable in an empty workbook',async()=>{
    db.user.findMany.mockResolvedValue([])
    const wb=new ExcelJS.Workbook();await wb.xlsx.load(await workbookFromSheets([await organizerSheet()]))
    const row=wb.getWorksheet('Liste organisateurs')!.getRow(1)
    expect(row.cellCount).toBe(5)
    row.eachCell(cell=>{expect(cell.font.color).toEqual({argb:'FFFFFFFF'});expect(cell.fill).toEqual({type:'pattern',pattern:'solid',fgColor:{argb:'FF4472C4'}})})
  })
  it('keeps the separate statistical workbook pseudonymous',async()=>{
    db.user.findMany.mockResolvedValue([{id:1,login:'Pseudo',groupId:null}]);db.siteSettings.findUnique.mockResolvedValue(null)
    for(const model of [db.organizationGroup,db.gameSession,db.userGame,db.pointBonus,db.eventAward,db.groupPoint,db.event,db.userEvent,db.videoGame,db.gameType])model.findMany.mockResolvedValue([])
    const report=await reportingData();expect(report.participants).toHaveLength(1)
    expect(db.user.findMany).toHaveBeenCalledWith(expect.objectContaining({where:{statisticsConsent:true},select:{id:true,login:true,groupId:true}}))
    const wb=new ExcelJS.Workbook();await wb.xlsx.load(await exportWorkbook());expect(wb.getWorksheet('Participants')).toBeDefined();expect(wb.getWorksheet('Liste organisateurs')).toBeUndefined()
    const json=JSON.stringify(report.sheets);expect(json).not.toContain('Prénom');expect(json).not.toContain('Email');expect(json).not.toContain('NomSecret')
  })
  it('includes all users only in the full workbook synthesis',async()=>{
    const consenting=person(1,true)
    const legacyCredit={id:1,userId:1,gameTypeId:10,gameSessionId:null,score:2,playedAt:new Date('2026-10-16T10:00:00Z')}
    const nonConsentingCredit={id:2,userId:2,gameTypeId:10,gameSessionId:202,score:4,playedAt:new Date('2026-10-16T10:00:00Z')}
    db.user.findMany.mockImplementation((args:{where?:{statisticsConsent?:boolean}})=>args.where?.statisticsConsent?[{id:1,login:consenting.login,groupId:1}]:[{id:1},{id:2}])
    db.organizationGroup.findMany.mockResolvedValue([{id:1,name:'Campus',kind:'STUDENT',active:true}])
    db.gameSession.findMany.mockImplementation((args:{where?:{OR?:unknown[]}})=>args.where?.OR?[]:[{id:202,submitterId:2,status:'APPROVED',teamMembers:[{userId:2}]}])
    db.userGame.findMany.mockImplementation((args:{where?:{user?:{statisticsConsent?:boolean}}})=>args.where?.user?[legacyCredit]:[legacyCredit,nonConsentingCredit])
    db.pointBonus.findMany.mockImplementation((args:{where?:{user?:{statisticsConsent?:boolean}}})=>args.where?.user?[]:[{userId:2,points:2}])
    db.eventAward.findMany.mockImplementation((args:{where?:{user?:{statisticsConsent?:boolean}}})=>args.where?.user?[]:[{userId:2,points:3}])
    db.groupPoint.findMany.mockResolvedValue([{id:1,groupId:1,points:5,reason:'Collectif',grantedById:1,createdAt:new Date('2026-10-16T10:00:00Z')}])
    db.event.findMany.mockResolvedValue([])
    db.userEvent.findMany.mockImplementation((args:{where?:{user?:{statisticsConsent?:boolean}}})=>args.where?.user?[{eventId:1,userId:1,registeredAt:new Date('2026-10-16T10:00:00Z'),isPresent:true}]:[{eventId:1,userId:1,isPresent:true},{eventId:1,userId:2,isPresent:false}])
    db.videoGame.findMany.mockResolvedValue([])
    db.gameType.findMany.mockResolvedValue([])
    db.siteSettings.findUnique.mockResolvedValue(null)

    const consentedReport=await reportingData()
    expect(consentedReport.kpis).toMatchObject({participants:1,activePlayers:1,sessions:0,individualPoints:2,totalPoints:7,registrations:1,present:1})
    expect(consentedReport.sheets.find(sheet=>sheet.name==='Synthèse')?.rows.find(row=>row[0]==='Participants')?.[1]).toBe(1)
    const workbook=new ExcelJS.Workbook()
    await workbook.xlsx.load(await exportWorkbook())
    const synthesis=workbook.getWorksheet('Synthèse')!
    const summaryValue=(label:string)=>Array.from({length:synthesis.rowCount-1},(_,index)=>synthesis.getRow(index+2)).find(row=>row.getCell(1).value===label)?.getCell(2).value
    expect(summaryValue('Participants')).toBe(2)
    expect(summaryValue('Joueurs actifs')).toBe(2)
    expect(summaryValue('Parties déclarées')).toBe(1)
    expect(summaryValue('Parties validées')).toBe(1)
    expect(summaryValue('Points individuels')).toBe(11)
    expect(summaryValue('Total général')).toBe(16)
    expect(summaryValue('Inscriptions aux événements')).toBe(2)
    expect(summaryValue('Présences confirmées')).toBe(1)
    expect(summaryValue('Périmètre')).toContain('tous les utilisateurs')
    expect(db.user.findMany).toHaveBeenCalledWith({select:{id:true},orderBy:{id:'asc'}})
    expect(JSON.stringify(workbook.model)).not.toContain('Pseudo-2')

    for(const sheet of consentedReport.sheets.filter(source=>source.name!=='Synthèse')) {
      const worksheet=workbook.getWorksheet(sheet.name)!
      const rows=sheet.rows.map((_,rowIndex)=>sheet.columns.map((_,columnIndex)=>worksheet.getCell(rowIndex+2,columnIndex+1).value??null))
      expect(rows).toEqual(sheet.rows.map(row=>row.map(value=>value??null)))
    }
  })
})
