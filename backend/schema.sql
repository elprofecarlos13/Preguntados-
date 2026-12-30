-- Preguntados Educativo - GPL-3.0-or-later. No direct student table access.
-- Run ONLY in a dedicated, authorized Preguntados project.
begin;
create schema if not exists preguntados_private;
revoke all on schema preguntados_private from public, anon, authenticated;
grant usage on schema preguntados_private to service_role;

create table if not exists preguntados_private.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 50),
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  kind text not null default 'class' check (kind in ('class','general')),
  enabled boolean not null default false,
  expires_at timestamptz not null default (now()+interval '7 days'),
  max_players integer not null default 60 check (max_players between 2 and 500),
  created_at timestamptz not null default now()
);
create table if not exists preguntados_private.players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references preguntados_private.rooms(id) on delete cascade,
  alias text not null check (alias ~ '^[[:alnum:]_-]{2,20}$'),
  alias_key text generated always as (lower(alias)) stored,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now()+interval '24 hours'),
  unique(room_id,alias_key)
);
create table if not exists preguntados_private.questions (
  id text primary key,
  category text not null check (category in ('lengua','naturales','sociales','matematicas','tecnologia','entretenimiento','cultura')),
  question text not null check (char_length(question) between 1 and 500),
  options jsonb not null check (jsonb_typeof(options)='array' and jsonb_array_length(options)=4),
  correct_option integer not null check (correct_option between 0 and 3),
  enabled boolean not null default true
);
create index if not exists preguntados_questions_category on preguntados_private.questions(category) where enabled;
create table if not exists preguntados_private.rounds (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references preguntados_private.players(id) on delete cascade,
  category text not null,
  snapshots jsonb not null check (jsonb_typeof(snapshots)='array' and jsonb_array_length(snapshots)=5),
  answered_count integer not null default 0 check (answered_count between 0 and 5),
  points integer not null default 0 check (points between 0 and 25),
  correct_answers integer not null default 0 check (correct_answers between 0 and 5),
  status text not null default 'open' check (status in ('open','complete','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists preguntados_one_open_round on preguntados_private.rounds(player_id) where status='open';
create index if not exists preguntados_rounds_player_category on preguntados_private.rounds(player_id,category);
create table if not exists preguntados_private.answers (
  round_id uuid not null references preguntados_private.rounds(id) on delete cascade,
  question_index integer not null check (question_index between 0 and 4),
  selected_option integer not null check (selected_option between 0 and 3),
  response jsonb not null,
  primary key(round_id,question_index)
);
create table if not exists preguntados_private.rate_limits (
  scope text not null,
  bucket timestamptz not null,
  uses integer not null default 1 check(uses>0),
  primary key(scope,bucket)
);
alter table preguntados_private.rooms enable row level security;
alter table preguntados_private.players enable row level security;
alter table preguntados_private.questions enable row level security;
alter table preguntados_private.rounds enable row level security;
alter table preguntados_private.answers enable row level security;
alter table preguntados_private.rate_limits enable row level security;
revoke all on all tables in schema preguntados_private from public, anon, authenticated;
grant select,insert,update,delete on all tables in schema preguntados_private to service_role;

create or replace function preguntados_private.consume(p_scope text,p_bucket timestamptz,p_limit integer)
returns boolean language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
  insert into preguntados_private.rate_limits(scope,bucket) values (p_scope,p_bucket)
  on conflict(scope,bucket) do update set uses=preguntados_private.rate_limits.uses+1
    where preguntados_private.rate_limits.uses < p_limit returning uses into n;
  return n is not null;
end;$$;
create or replace function preguntados_private.question_for(p_snapshot jsonb,p_index integer)
returns jsonb language sql immutable security invoker set search_path='' as $$
  select case when p_index between 0 and 4 then jsonb_build_object(
    'text',p_snapshot->p_index->>'text',
    'options',p_snapshot->p_index->'options',
    'index',p_index) else 'null'::jsonb end;
$$;
-- Randomize option order per round, preserving the answer index.
create or replace function preguntados_private.shuffled_question(p_text text,p_options jsonb,p_correct integer)
returns jsonb language sql volatile security invoker set search_path='' as $$
 with opts as materialized (
  select value,ordinality,random() as rnd
  from jsonb_array_elements(p_options) with ordinality
 ), numbered as (
  select value,ordinality,row_number() over(order by rnd,ordinality)-1 as idx from opts
 )
 select jsonb_build_object('text',p_text,'options',jsonb_agg(value order by idx),
  'correctOption',max(idx) filter(where ordinality-1=p_correct))
 from numbered;
$$;
create or replace function preguntados_private.totals(p_player uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('points',coalesce(sum(points),0),'correctAnswers',coalesce(sum(correct_answers),0))
 from preguntados_private.rounds where player_id=p_player;
$$;
create or replace function preguntados_private.round_payload(r preguntados_private.rounds)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('roundId',r.id,'category',r.category,'total',5,
  'question',preguntados_private.question_for(r.snapshots,r.answered_count),
  'points',r.points,'correctAnswers',r.correct_answers,
  'playerPoints',preguntados_private.totals(r.player_id)->'points');
$$;
revoke execute on all functions in schema preguntados_private from public, anon, authenticated;
grant execute on all functions in schema preguntados_private to service_role;

create or replace function public.preguntados_action(p_action text,p_data jsonb,p_ip_hash text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  rm preguntados_private.rooms%rowtype;
  pl preguntados_private.players%rowtype;
  rd preguntados_private.rounds%rowtype;
  prev preguntados_private.answers%rowtype;
  result jsonb; bank jsonb; cat text; answer_index integer; selected integer;
  correct_index integer; correct boolean; new_points integer; ts timestamptz := now();
  top_list jsonb; player_totals jsonb;
begin
  -- Deliberate JSON errors (no exception) preserve rate counters on rejected requests.
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('error','invalid_request','status',400);
  end if;
  if not preguntados_private.consume('global-month',date_trunc('month',ts),220000)
     or not preguntados_private.consume('global-day',date_trunc('day',ts),8000)
     or not preguntados_private.consume('ip:'||p_ip_hash,date_trunc('hour',ts),1200) then
    return jsonb_build_object('error','rate_limit','status',429);
  end if;

  if p_action='join' then
    if not preguntados_private.consume('join:'||p_ip_hash,date_trunc('hour',ts),120) then
      return jsonb_build_object('error','rate_limit','status',429);
    end if;
    if coalesce(p_data->>'alias','') !~ '^[[:alnum:]_-]{2,20}$' or
       coalesce(p_data->>'codeHash','') !~ '^[0-9a-f]{64}$' or
       coalesce(p_data->>'newTokenHash','') !~ '^[0-9a-f]{64}$' then
      return jsonb_build_object('error','invalid_request','status',400);
    end if;
    select * into rm from preguntados_private.rooms
      where code_hash=p_data->>'codeHash' and enabled and expires_at>ts for update;
    if not found then return jsonb_build_object('error','room_unavailable','status',404); end if;
    if (select count(*) from preguntados_private.players where room_id=rm.id)>=rm.max_players then
      return jsonb_build_object('error','room_full','status',409);
    end if;
    if exists(select 1 from preguntados_private.players where room_id=rm.id and alias_key=lower(p_data->>'alias')) then
      return jsonb_build_object('error','alias_unavailable','status',409);
    end if;
    insert into preguntados_private.players(room_id,alias,token_hash,expires_at)
      values(rm.id,p_data->>'alias',p_data->>'newTokenHash',rm.expires_at)
      returning * into pl;
    return jsonb_build_object('alias',pl.alias,'roomName',rm.name,'roomKind',rm.kind,'points',0,'correctAnswers',0,
      'activeRound',null,'expiresAt',pl.expires_at);
  end if;

  if coalesce(p_data->>'tokenHash','') !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('error','invalid_session','status',401);
  end if;
  select * into pl from preguntados_private.players where token_hash=p_data->>'tokenHash'
    and expires_at>ts for update;
  if not found then return jsonb_build_object('error','invalid_session','status',401); end if;
  select * into rm from preguntados_private.rooms where id=pl.room_id and enabled and expires_at>ts;
  if not found then return jsonb_build_object('error','invalid_session','status',401); end if;
  if not preguntados_private.consume('player:'||pl.id::text,date_trunc('hour',ts),240) then
    return jsonb_build_object('error','rate_limit','status',429);
  end if;

  if p_action='session' then
    select * into rd from preguntados_private.rounds where player_id=pl.id and status='open';
    player_totals := preguntados_private.totals(pl.id);
    return jsonb_build_object('alias',pl.alias,'roomName',rm.name,'roomKind',rm.kind,'points',player_totals->'points',
      'correctAnswers',player_totals->'correctAnswers','expiresAt',pl.expires_at,
      'activeRound',case when rd.id is not null then preguntados_private.round_payload(rd) else null end);
  elsif p_action='start' then
    cat := p_data->>'category';
    if cat is null or cat not in ('lengua','naturales','sociales','matematicas','tecnologia','entretenimiento','cultura') then
      return jsonb_build_object('error','invalid_category','status',400);
    end if;
    select * into rd from preguntados_private.rounds where player_id=pl.id and status='open';
    if found then
      if rd.category<>cat then return jsonb_build_object('error','round_open','status',409); end if;
      return preguntados_private.round_payload(rd);
    end if;
    if (select count(*) from preguntados_private.rounds where player_id=pl.id and created_at>=date_trunc('day',ts))>=30 then
      return jsonb_build_object('error','round_limit','status',429);
    end if;
    select jsonb_agg(q.data) into bank from (
      select preguntados_private.shuffled_question(question,options,correct_option) data
      from preguntados_private.questions where category=cat and enabled order by random() limit 5
    ) q;
    if bank is null or jsonb_array_length(bank)<>5 then
      return jsonb_build_object('error','bank_unavailable','status',503);
    end if;
    insert into preguntados_private.rounds(player_id,category,snapshots) values(pl.id,cat,bank) returning * into rd;
    return preguntados_private.round_payload(rd);
  elsif p_action in ('answer','cancel') then
    if coalesce(p_data->>'roundId','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      return jsonb_build_object('error','invalid_round','status',400);
    end if;
    select * into rd from preguntados_private.rounds where id=(p_data->>'roundId')::uuid
      and player_id=pl.id for update;
    if not found then return jsonb_build_object('error','round_unavailable','status',404); end if;
    if p_action='cancel' then
      if rd.status='open' then
        update preguntados_private.rounds set status='closed',updated_at=ts where id=rd.id returning * into rd;
      end if;
      return jsonb_build_object('roundId',rd.id,'points',rd.points,'correctAnswers',rd.correct_answers,
        'playerPoints',preguntados_private.totals(pl.id)->'points','done',true);
    end if;
    if jsonb_typeof(p_data->'index') is distinct from 'number' or
       jsonb_typeof(p_data->'option') is distinct from 'number' or
       coalesce(p_data->>'index','') !~ '^[0-4]$' or coalesce(p_data->>'option','') !~ '^[0-3]$' then
      return jsonb_build_object('error','invalid_answer','status',400);
    end if;
    answer_index := (p_data->>'index')::integer; selected := (p_data->>'option')::integer;
    select * into prev from preguntados_private.answers where round_id=rd.id and question_index=answer_index;
    if found then
      if prev.selected_option=selected then return prev.response; end if;
      return jsonb_build_object('error','answer_already_recorded','status',409);
    end if;
    if rd.status<>'open' or answer_index<>rd.answered_count then
      return jsonb_build_object('error','question_out_of_order','status',409);
    end if;
    correct_index := (rd.snapshots->answer_index->>'correctOption')::integer;
    correct := selected=correct_index;
    new_points := greatest(0,rd.points + case when correct then 5 when answer_index>=2 then -2 else 0 end);
    update preguntados_private.rounds set points=new_points,answered_count=answered_count+1,
      correct_answers=correct_answers+(case when correct then 1 else 0 end),
      status=case when answered_count+1=5 then 'complete' else 'open' end,updated_at=ts
    where id=rd.id returning * into rd;
    result := jsonb_build_object('correct',correct,'correctOption',correct_index,'points',rd.points,
      'correctAnswers',rd.correct_answers,'playerPoints',preguntados_private.totals(pl.id)->'points',
      'done',rd.status='complete','question',preguntados_private.question_for(rd.snapshots,rd.answered_count));
    insert into preguntados_private.answers(round_id,question_index,selected_option,response)
      values(rd.id,answer_index,selected,result);
    return result;
  elsif p_action='ranking' then
    cat := nullif(p_data->>'category','');
    if cat is not null and cat not in ('lengua','naturales','sociales','matematicas','tecnologia','entretenimiento','cultura') then
      return jsonb_build_object('error','invalid_category','status',400);
    end if;
    select coalesce(jsonb_agg(to_jsonb(x) order by x.points desc,x."correctAnswers" desc,x."updatedAt" asc,x.alias),'[]'::jsonb)
      into top_list from (
      select p.alias,sum(r.points) points,sum(r.correct_answers) "correctAnswers",
       count(*) filter(where r.status<>'open') rounds,
       coalesce(max(r.points) filter(where r.status='complete'),0) "bestRound",
       max(r.updated_at) "updatedAt"
      from preguntados_private.players p join preguntados_private.rounds r on r.player_id=p.id
      where p.room_id=pl.room_id and r.answered_count>0 and (cat is null or r.category=cat)
      group by p.id,p.alias order by points desc,"correctAnswers" desc,"updatedAt" asc,p.alias limit 50
    ) x;
    return jsonb_build_object('ranking',top_list,'roomName',rm.name,'category',cat);
  elsif p_action='logout' then
    update preguntados_private.players set expires_at=ts where id=pl.id;
    return jsonb_build_object('ok',true);
  end if;
  return jsonb_build_object('error','invalid_action','status',400);
end;$$;
revoke execute on function public.preguntados_action(text,jsonb,text) from public, anon, authenticated;
grant execute on function public.preguntados_action(text,jsonb,text) to service_role;
commit;
