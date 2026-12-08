// Run against an isolated in-memory PostgreSQL instance, never an operational DB.
// Pass the path to an installed @electric-sql/pglite/dist/index.js as argv[2].
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const { PGlite } = await import(process.argv[2] ? pathToFileURL(resolve(process.argv[2])).href : '@electric-sql/pglite');
const db = new PGlite();
try {
  // Minimal substitutes for Supabase's Auth schema and existing timestamp trigger.
  await db.exec(`
    create schema auth;
    create role anon;
    create role authenticated;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$select current_setting('request.jwt.claim.sub', true)::uuid$$;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid() to authenticated;
    create function public.set_device_progress_updated_at() returns trigger language plpgsql as
      $$begin new.updated_at = now(); return new; end;$$;
  `);
  await db.exec(await readFile(new URL('../../supabase/migrations/20261208000000_user_progress.sql', import.meta.url), 'utf8'));
  const a = '11111111-1111-4111-8111-111111111111';
  const b = '22222222-2222-4222-8222-222222222222';
  await db.exec(`insert into auth.users values ('${a}'), ('${b}'); set role authenticated; select set_config('request.jwt.claim.sub','${a}',false);`);
  await db.query('insert into user_progress(user_id,snapshot) values ($1,$2)', [a, { user: { name: 'A' } }]);
  await assert.rejects(db.query('insert into user_progress(user_id,snapshot) values ($1,$2)', [b, {}]), /row-level security/);
  await db.exec(`select set_config('request.jwt.claim.sub','${b}',false)`);
  assert.equal((await db.query('select * from user_progress')).rows.length, 0);
  assert.equal((await db.query('update user_progress set snapshot = $1 where user_id = $2 returning *', [{}, a])).rows.length, 0);
  assert.equal((await db.query('delete from user_progress where user_id = $1 returning *', [a])).rows.length, 0);
  await db.exec('set role anon');
  await assert.rejects(db.query('select * from user_progress'), /permission denied/);
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${a}',false)`);
  assert.equal((await db.query('select * from user_progress')).rows.length, 1);
  assert.equal((await db.query('delete from user_progress where user_id = $1 returning *', [a])).rows.length, 1);
  console.log('RLS passed: owner access/delete; cross-account select/insert/update/delete denied; anonymous denied');
} finally { await db.close(); }
