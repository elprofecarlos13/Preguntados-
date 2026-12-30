-- SPDX-License-Identifier: GPL-3.0-or-later
-- Teacher-only room administration; never stores the raw teacher key or raw classroom code.
begin;
create table if not exists preguntados_private.teacher_keys(
  key_hash text primary key check (key_hash~'^[0-9a-f]{64}$'),
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
alter table preguntados_private.teacher_keys enable row level security;
revoke all on table preguntados_private.teacher_keys from public,anon,authenticated;
grant select on table preguntados_private.teacher_keys to service_role;
create or replace function public.preguntados_teacher(p_action text,p_data jsonb,p_ip_hash text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare ts timestamptz:=now(); rm preguntados_private.rooms%rowtype; result jsonb; nm text; maxp int; dur int;
begin
 if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then return jsonb_build_object('error','invalid_request','status',400); end if;
 if not preguntados_private.consume('teacher-ip:'||p_ip_hash,date_trunc('hour',ts),120) then return jsonb_build_object('error','rate_limit','status',429); end if;
 if not exists(select 1 from preguntados_private.teacher_keys where key_hash=p_data->>'keyHash' and enabled) then
  return jsonb_build_object('error','invalid_teacher','status',401);
 end if;
 if p_action='teacher_list' then
  select coalesce(jsonb_agg(to_jsonb(x) order by x."createdAt" desc),'[]'::jsonb) into result
  from (select r.id,r.name,r.kind,r.enabled,r.expires_at "expiresAt",r.max_players "capacity",r.created_at "createdAt",
   (select count(*) from preguntados_private.players p where p.room_id=r.id) players
   from preguntados_private.rooms r order by r.created_at desc limit 100) x;
  return jsonb_build_object('rooms',result);
 elsif p_action='teacher_create' then
  nm:=trim(coalesce(p_data->>'name',''));
  if length(nm) not between 1 and 50 or coalesce(p_data->>'codeHash','') !~ '^[0-9a-f]{64}$'
    or coalesce(p_data->>'capacity','') !~ '^[0-9]{1,3}$'
    or coalesce(p_data->>'days','') !~ '^[0-9]{1,3}$' then return jsonb_build_object('error','invalid_request','status',400); end if;
  maxp:=(p_data->>'capacity')::int; dur:=(p_data->>'days')::int;
  if maxp not between 2 and 100 or dur not between 1 and 180 then return jsonb_build_object('error','invalid_request','status',400);end if;
  if (select count(*) from preguntados_private.rooms where kind='class' and enabled and expires_at>ts)>=50 then
   return jsonb_build_object('error','room_limit','status',429);
  end if;
  insert into preguntados_private.rooms(name,code_hash,kind,enabled,expires_at,max_players)
   values(nm,p_data->>'codeHash','class',true,ts+make_interval(days=>dur),maxp) returning * into rm;
  return jsonb_build_object('id',rm.id,'name',rm.name,'expiresAt',rm.expires_at,'capacity',rm.max_players);
 elsif p_action in ('teacher_close','teacher_rank') then
  if coalesce(p_data->>'roomId','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
   return jsonb_build_object('error','invalid_request','status',400);
  end if;
  select * into rm from preguntados_private.rooms where id=(p_data->>'roomId')::uuid;
  if not found then return jsonb_build_object('error','room_unavailable','status',404);end if;
  if p_action='teacher_close' then
   if rm.kind<>'class' then return jsonb_build_object('error','invalid_request','status',400);end if;
   update preguntados_private.rooms set enabled=false where id=rm.id;
   return jsonb_build_object('ok',true);
  end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.points desc,x."correctAnswers" desc,x.alias),'[]'::jsonb) into result
  from (select p.alias,sum(r.points) points,sum(r.correct_answers) "correctAnswers",
   coalesce(max(r.points) filter(where r.status='complete'),0) "bestRound"
   from preguntados_private.players p join preguntados_private.rounds r on r.player_id=p.id
   where p.room_id=rm.id and r.answered_count>0 group by p.id,p.alias order by points desc,"correctAnswers" desc,p.alias limit 100) x;
  return jsonb_build_object('ranking',result,'roomName',rm.name);
 end if;
 return jsonb_build_object('error','invalid_action','status',400);
end;$$;
revoke execute on function public.preguntados_teacher(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.preguntados_teacher(text,jsonb,text) to service_role;
commit;
