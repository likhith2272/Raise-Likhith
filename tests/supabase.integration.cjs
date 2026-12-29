// Optional integration test, run with @electric-sql/pglite on NODE_PATH.
const {PGlite}=require('@electric-sql/pglite')
const assert=require('node:assert/strict')
;(async()=>{
 const db=new PGlite()
 await db.exec(`create role anon;create role authenticated; create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;
 grant usage on schema auth to authenticated;`)
 const schema=require('fs').readFileSync('supabase.sql','utf8')
 await db.exec(schema);await db.exec(schema)
 const a='11111111-1111-1111-1111-111111111111',b='22222222-2222-2222-2222-222222222222'
 await db.exec(`insert into auth.users values ('${a}'),('${b}');set role authenticated;set app.uid='${a}'`)
 async function rpc(n=0,delta=null,version=null){
  return (await db.query('select public.raise_sync($1,$2,$3) as data',[n,delta?JSON.stringify(delta):null,version])).rows[0].data
 }
 assert.equal((await rpc()).rev,0)
 await rpc(0,{created:'2026-12-29',order:[],'p:name':'L'})
 await rpc(1,{'p:name':'New'})
 await assert.rejects(rpc(1,{'p:name':'Stale'}))
 assert.deepEqual((await rpc(1)).items,{'p:name':'New'})
 assert.equal((await rpc(0,null,1)).items['p:name'],'L')
 for(let i=2;i<34;i++)await rpc(i,{'p:name':String(i)})
 assert.equal((await rpc()).versions.length,30)
 await db.exec(`set app.uid='${b}'`)
 assert.equal((await rpc()).rev,0)
 for(const t of ['raise_items','raise_history','raise_backups']){
  assert.equal((await db.query('select * from '+t)).rows.length,0)
  await assert.rejects(db.exec('delete from '+t))
 }
 await db.exec('set role anon')
 await assert.rejects(rpc())
 await db.close()
 console.log('PASS SQL ownership, anonymous denial, stale writes, version restore and retention')
})().catch(e=>{console.error(e.message,e.where);process.exitCode=1})