-- Reactions and question bank during the presentation
create table public.qa_state (id int primary key default 1 check (id = 1), show boolean not null default false);
insert into public.qa_state (id) values (1);
create table public.reactions (
  id bigint generated always as identity primary key,
  slide int not null,
  kind text not null check (kind in ('like','love','wow')),
  created_at timestamptz not null default now()
);
-- no participant id: anonymous questions cannot be traced back
create table public.questions (
  id bigint generated always as identity primary key,
  name text,
  slide int not null,
  body text not null check (char_length(body) between 3 and 300),
  answered boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.live_rate (
  participant_id uuid primary key references public.participants(id) on delete cascade,
  react_at timestamptz, ask_at timestamptz
);
alter table public.qa_state enable row level security;
alter table public.reactions enable row level security;
alter table public.questions enable row level security;
alter table public.live_rate enable row level security;
create policy qa_state_read on public.qa_state for select using (true);
create policy reactions_read on public.reactions for select using (true);
alter publication supabase_realtime add table public.qa_state, public.reactions;
grant select on public.reactions, public.qa_state to anon;

create function public.p_react(pid uuid, k text) returns jsonb language plpgsql security definer set search_path = public as $$
declare ev record; n int;
begin
  select phase, slide into ev from event_state limit 1;
  if ev.phase <> 'talk' then return '{"status":"closed"}'; end if;
  if not exists (select 1 from participants where id = pid) then return '{"status":"unknown"}'; end if;
  insert into live_rate as r (participant_id, react_at) values (pid, now())
    on conflict (participant_id) do update set react_at = now()
    where r.react_at is null or r.react_at < now() - interval '1.5 seconds';
  get diagnostics n = row_count;
  if n = 0 then return '{"status":"wait"}'; end if;
  insert into reactions (slide, kind) values (coalesce(ev.slide, 1), k);
  return '{"status":"ok"}';
end $$;

create function public.p_ask(pid uuid, q text, anon boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare ev record; who text; n int; t text := left(btrim(q), 300);
begin
  select phase, slide into ev from event_state limit 1;
  if ev.phase <> 'talk' then return '{"status":"closed"}'; end if;
  select p.name into who from participants p where p.id = pid;
  if not found then return '{"status":"unknown"}'; end if;
  if char_length(t) < 3 then return '{"status":"empty"}'; end if;
  insert into live_rate as r (participant_id, ask_at) values (pid, now())
    on conflict (participant_id) do update set ask_at = now()
    where r.ask_at is null or r.ask_at < now() - interval '10 seconds';
  get diagnostics n = row_count;
  if n = 0 then return '{"status":"wait"}'; end if;
  insert into questions (name, slide, body) values (case when anon then null else who end, coalesce(ev.slide, 1), t);
  return '{"status":"ok"}';
end $$;

create function public.screen_questions() returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object('show', s.show, 'items', case when s.show then
    coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'body', body) order by id) from questions where not answered), '[]'::jsonb)
    else '[]'::jsonb end) from qa_state s where s.id = 1
$$;

create function public.mod_live(p text) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not mod_login(p) then raise exception 'not_authorized'; end if;
  return jsonb_build_object(
    'show', (select show from qa_state where id = 1),
    'questions', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'slide', slide, 'body', body, 'answered', answered, 'at', created_at) order by id desc) from questions), '[]'::jsonb),
    'reactions', coalesce((select jsonb_agg(x) from (select slide, kind, count(*)::int as n from reactions group by slide, kind order by slide, kind) x), '[]'::jsonb));
end $$;

create function public.mod_show_questions(p text, v boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not mod_login(p) then raise exception 'not_authorized'; end if;
  update qa_state set show = v where id = 1;
end $$;

create function public.mod_answer(p text, qid bigint, v boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not mod_login(p) then raise exception 'not_authorized'; end if;
  update questions set answered = v where id = qid;
end $$;

create function public.mod_reset_live(p text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not mod_login(p) then raise exception 'not_authorized'; end if;
  delete from reactions where true; delete from questions where true; delete from live_rate where true;
  update qa_state set show = false where id = 1;
end $$;
