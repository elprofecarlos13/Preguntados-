-- Add the Cultura general category to existing Preguntados installations.
-- Additive schema change. Existing questions, sessions, rounds and scores are preserved.
begin;
alter table preguntados_private.questions drop constraint if exists questions_category_check;
alter table preguntados_private.questions
 add constraint questions_category_check check(category in ('lengua','naturales','sociales','matematicas','tecnologia','entretenimiento','cultura'));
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
