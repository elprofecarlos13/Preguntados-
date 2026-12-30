import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
const read = relative=>readFileSync(new URL(relative,import.meta.url),'utf8');
test('schema, seed, grants and shared-room scoring in disposable PostgreSQL', async()=>{
 const db=new PGlite();
 try {
  await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
  // Emulate existing production schema with the six original categories, then migrate.
  const schema=read('../schema.sql').replaceAll("'tecnologia','entretenimiento','cultura'","'tecnologia','entretenimiento'");
  await db.exec(schema);
  await db.exec("insert into preguntados_private.questions(id,category,question,options,correct_option) values ('old-check','lengua','Existing row','[\"A\",\"B\",\"C\",\"D\"]',0)");
  await db.exec(read('../add-cultura.sql'));
  assert.equal((await db.query("select question from preguntados_private.questions where id='old-check'")).rows[0].question,'Existing row');
  await db.exec(read('../seed.sql'));
  const {rows}=await db.query('select category,count(*)::integer n from preguntados_private.questions where enabled group by category');
  for(const category of ['lengua','naturales','sociales','matematicas','tecnologia','entretenimiento']) assert(rows.some(r=>r.category===category&&r.n>=5));
  // Test additive migration even while expanded seed is awaiting regeneration.
  await db.exec("insert into preguntados_private.questions(id,category,question,options,correct_option) values ('cultura-migration-test','cultura','Prueba','[\"A\",\"B\",\"C\",\"D\"]',0)");
  assert.equal((await db.query("select count(*)::integer n from preguntados_private.questions where category='cultura' and id='cultura-migration-test'")).rows[0].n,1);
  await db.exec(read('./integration.sql'));
 } finally {await db.close();}
});
