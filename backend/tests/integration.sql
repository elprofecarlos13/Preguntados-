-- Run on a disposable test project/database after schema.sql. All fixtures rolled back.
begin;
do $$ begin
  if has_function_privilege('anon','public.preguntados_action(text,jsonb,text)','EXECUTE')
  or has_function_privilege('authenticated','public.preguntados_action(text,jsonb,text)','EXECUTE')
  or has_schema_privilege('anon','preguntados_private','USAGE')
  or has_schema_privilege('authenticated','preguntados_private','USAGE')
  then raise exception 'Unauthorized direct access'; end if;
end $$;
set local role service_role;
do $$
declare
 ip text:=repeat('b',64); k text:=repeat('a',64); k2 text:=repeat('c',64);
 room text:=repeat('d',64); room2 text:=repeat('e',64);
 data jsonb; saved jsonb; qid text; r2 text; ans jsonb; i integer; actual integer; chosen integer; snapshot jsonb;
begin
 insert into preguntados_private.rooms(name,code_hash,enabled,kind) values('Room 1',room,true,'class'),('Room 2',room2,true,'general');
 insert into preguntados_private.questions(id,category,question,options,correct_option)
 select 'fixture-'||g.n,'tecnologia','Question '||g.n,'["A","B","C","D"]'::jsonb,0
 from generate_series(1,5) as g(n);
 -- Disable other rows in the transaction only, to guarantee same expected answer.
 update preguntados_private.questions set enabled=false where category='tecnologia' and id not like 'fixture-%';
 data:=public.preguntados_action('join',jsonb_build_object('alias','Demo1','codeHash',room,'newTokenHash',k),ip);
 if data->>'alias'<>'Demo1' or data ? 'error' then raise exception 'join failed: %',data; end if;
 data:=public.preguntados_action('join',jsonb_build_object('alias','demo1','codeHash',room,'newTokenHash',repeat('f',64)),ip);
 if data->>'error' is distinct from 'alias_unavailable' then raise exception 'Alias collision'; end if;
 data:=public.preguntados_action('join',jsonb_build_object('alias','Demo1','codeHash',room2,'newTokenHash',k2),ip);
 if data ? 'error' then raise exception 'Alias should be room-scoped'; end if;
 data:=public.preguntados_action('start',jsonb_build_object('tokenHash',k,'category','tecnologia'),ip);
 qid:=data->>'roundId';
 if qid is null or data->'question' ? 'correctOption' then raise exception 'Start leaks answer/failed'; end if;
 data:=public.preguntados_action('start',jsonb_build_object('tokenHash',k,'category','tecnologia'),ip);
 if data->>'roundId' is distinct from qid then raise exception 'Start retry created another round'; end if;
 data:=public.preguntados_action('session',jsonb_build_object('tokenHash',k),ip);
 if data->'activeRound'->>'roundId' is distinct from qid then raise exception 'Resume session lost round'; end if;
 data:=public.preguntados_action('answer',jsonb_build_object('tokenHash',k2,'roundId',qid,'index',0,'option',0),ip);
 if data->>'error' is distinct from 'round_unavailable' then raise exception 'Cross-room answer accepted'; end if;
 data:=public.preguntados_action('answer',jsonb_build_object('tokenHash',k,'roundId',qid,'index',2,'option',0),ip);
 if data->>'error' is distinct from 'question_out_of_order' then raise exception 'Skipped question accepted'; end if;
 for i in 0..4 loop
  select snapshots->i into snapshot from preguntados_private.rounds where id=qid::uuid;
  actual:=(snapshot->>'correctOption')::integer;
  if snapshot->'options'->>actual is distinct from 'A' then raise exception 'Shuffled answer mismatch'; end if;
  chosen:=case when i in(0,2) then (actual+1)%4 else actual end;
  ans:=jsonb_build_object('tokenHash',k,'roundId',qid,'index',i,'option',chosen,'points',99999);
  data:=public.preguntados_action('answer',ans,ip);
  if data ? 'error' then raise exception 'Answer failed: %',data; end if;
  if (data->>'points')::integer is distinct from (array[0,5,3,8,13])[i+1] then raise exception 'Wrong score: %',data; end if;
  saved:=public.preguntados_action('answer',ans,ip);
  if saved is distinct from data then raise exception 'Non-idempotent answer'; end if;
  saved:=public.preguntados_action('answer',jsonb_set(ans,'{option}',to_jsonb((chosen+1)%4)),ip);
  if saved->>'error' is distinct from 'answer_already_recorded' then raise exception 'Replay changed answer accepted'; end if;
 end loop;
 if data->>'done' is distinct from 'true' then raise exception 'Last question not completed'; end if;
 data:=public.preguntados_action('start',jsonb_build_object('tokenHash',k,'category','tecnologia'),ip);r2:=data->>'roundId';
 select (snapshots->0->>'correctOption')::integer into actual from preguntados_private.rounds where id=r2::uuid;
 data:=public.preguntados_action('answer',jsonb_build_object('tokenHash',k,'roundId',r2,'index',0,'option',actual),ip);
 if data->>'playerPoints' is distinct from '18' then raise exception 'Cumulative points failed'; end if;
 data:=public.preguntados_action('cancel',jsonb_build_object('tokenHash',k,'roundId',r2),ip);
 if data->>'playerPoints' is distinct from '18' then raise exception 'Partial score not retained'; end if;
 data:=public.preguntados_action('ranking',jsonb_build_object('tokenHash',k),ip);
 if data->'ranking'->0->>'points' is distinct from '18' then raise exception 'Incorrect ranking'; end if;
 data:=public.preguntados_action('ranking',jsonb_build_object('tokenHash',k2),ip);
 if data->'ranking' is distinct from '[]'::jsonb then raise exception 'Cross-room leaderboard leak'; end if;
 raise notice 'All backend integration assertions passed';
end $$;
reset role;
rollback;
