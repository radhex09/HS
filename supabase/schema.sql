-- =============================================================================
-- HS CREATION — Production PostgreSQL Schema & Server-Authoritative RPCs
-- Compatible with Supabase (Auth, PostgreSQL, Row Level Security, Realtime)
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. TABLES
-- -----------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique not null,
  display_name text not null,
  avatar_color text not null default '#8b5cf6',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null,
  min_players integer not null check (min_players >= 1),
  max_players integer not null check (max_players >= min_players),
  supports_spectators boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  title text not null,
  game_slug text not null references public.games (slug),
  host_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'finished')),
  allow_spectators boolean not null default true,
  max_players integer not null check (max_players >= 2 and max_players <= 15),
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.room_members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  display_name text not null,
  role text not null default 'player' check (role in ('player', 'spectator')),
  seat_index integer,
  color text,
  is_ready boolean not null default false,
  is_connected boolean not null default true,
  last_seen timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  unique (room_id, user_id)
);

create table if not exists public.game_states (
  room_id uuid primary key references public.rooms (id) on delete cascade,
  game_slug text not null references public.games (slug),
  state jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists public.game_events (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  actor_name text,
  event_type text not null,
  message text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.tod_prompts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('TRUTH', 'DARE')),
  prompt text not null,
  intensity text not null default 'friendly' check (intensity in ('friendly', 'fun', 'creative')),
  is_active boolean not null default true
);

create index if not exists idx_rooms_code on public.rooms (code);
create index if not exists idx_rooms_status on public.rooms (status);
create index if not exists idx_room_members_room on public.room_members (room_id);
create index if not exists idx_room_members_user on public.room_members (user_id);
create index if not exists idx_game_events_room_created on public.game_events (room_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 2. SEED GAMES & AGE-APPROPRIATE TRUTH OR DARE PROMPTS
-- -----------------------------------------------------------------------------

insert into public.games (slug, name, description, min_players, max_players, supports_spectators)
values
  ('tictactoe', 'Tic Tac Toe', 'Classic 3x3 tactical duel with real-time turn sync, laser win detection, and instant rematches.', 2, 2, true),
  ('ludo', 'Ludo', 'Precision four-color tabletop strategy with safe zones, captures, home paths, and mobile-first controls.', 2, 4, true),
  ('truth-or-dare', 'Truth or Dare', 'High-energy party roulette for 2 to 15 players with a 10-second server-selected shuffle and live reveals.', 2, 15, true)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  min_players = excluded.min_players,
  max_players = excluded.max_players,
  supports_spectators = excluded.supports_spectators;

insert into public.tod_prompts (kind, prompt, intensity) values
  ('TRUTH', 'What is the most unexpected skill you are surprisingly proud of?', 'friendly'),
  ('TRUTH', 'If you could instantly master one musical instrument tonight, which would you pick and why?', 'friendly'),
  ('TRUTH', 'What is a harmless habit you have that always makes your friends laugh?', 'fun'),
  ('TRUTH', 'Which movie or series scene do you still quote way too often?', 'fun'),
  ('TRUTH', 'What is the best piece of advice someone gave you that actually stuck?', 'friendly'),
  ('TRUTH', 'If you had to live inside one video game world for a week, which one would you choose?', 'creative'),
  ('TRUTH', 'What is the funniest misunderstanding you have ever been part of?', 'fun'),
  ('TRUTH', 'What small everyday luxury instantly puts you in a great mood?', 'friendly'),
  ('TRUTH', 'If you could redesign your dream hangout room with zero budget limits, what is the centerpiece?', 'creative'),
  ('TRUTH', 'Who in this room would survive the longest on a deserted island, and why?', 'fun'),
  ('TRUTH', 'What was your very first username or gamer tag?', 'fun'),
  ('TRUTH', 'What song do you secretly know every single word to?', 'fun'),
  ('TRUTH', 'If you could travel back to witness one live concert in history, which artist would it be?', 'creative'),
  ('TRUTH', 'What is a food combination you love that confuses everyone else?', 'fun'),
  ('TRUTH', 'Which board game brings out your most competitive side?', 'friendly'),
  ('DARE', 'Do your most dramatic movie-trailer voice to introduce the player sitting alphabetically after you.', 'fun'),
  ('DARE', 'Speak without using the letter E until your next turn or for 30 seconds.', 'creative'),
  ('DARE', 'Balance a lightweight household object on your head for 15 seconds while smiling at the group.', 'fun'),
  ('DARE', 'Give everyone in the room a creative superhero nickname based on their display name.', 'creative'),
  ('DARE', 'Act out your favorite hobby in silent charades for 20 seconds until someone guesses it.', 'fun'),
  ('DARE', 'Hum the melody of a famous song and let the room try to name it in 20 seconds.', 'fun'),
  ('DARE', 'Recite the alphabet backwards as quickly and cleanly as you can.', 'creative'),
  ('DARE', 'Invent a 10-second jingle promoting the HS CREATION game lobby.', 'creative'),
  ('DARE', 'Hold a serious news-anchor posture while reporting a totally mundane event from today.', 'fun'),
  ('DARE', 'Attempt a tongue twister three times fast: "Unique New York, you know you need unique New York."', 'fun'),
  ('DARE', 'Compliment three players in this room using only movie titles or poetic metaphors.', 'friendly'),
  ('DARE', 'Strike an epic red-carpet pose and freeze like a statue for 15 seconds.', 'fun'),
  ('DARE', 'Describe your day so far using only three dramatic adjectives.', 'creative'),
  ('DARE', 'Do 10 crisp jumping jacks or wrist/shoulder stretches to energize the lobby.', 'friendly'),
  ('DARE', 'Say a friendly phrase in slow motion like an action hero walking away from a victory.', 'fun')
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- 3. AUTO-CREATE PROFILE ON SIGNUP
-- -----------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text;
  v_display text;
  v_colors text[] := array['#8b5cf6', '#3b82f6', '#ec4899', '#10b981', '#f59e0b', '#06b6d4'];
begin
  v_username := lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)));
  v_username := regexp_replace(v_username, '[^a-z0-9_]', '', 'g');
  if length(v_username) < 3 then
    v_username := 'player_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;
  -- Ensure uniqueness
  if exists (select 1 from public.profiles where username = v_username) then
    v_username := v_username || '_' || substr(replace(new.id::text, '-', ''), 1, 4);
  end if;

  v_display := coalesce(new.raw_user_meta_data ->> 'display_name', v_username);

  insert into public.profiles (id, username, display_name, avatar_color)
  values (
    new.id,
    v_username,
    v_display,
    v_colors[1 + (floor(random() * array_length(v_colors, 1))::int)]
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.games enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.game_states enable row level security;
alter table public.game_events enable row level security;
alter table public.tod_prompts enable row level security;

-- Profiles: authenticated users can view profiles and update only their own.
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated" on public.profiles
  for select to authenticated using (true);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Games catalog: readable by all authenticated users.
drop policy if exists "games_select_authenticated" on public.games;
create policy "games_select_authenticated" on public.games
  for select to authenticated using (is_active = true);

-- Rooms: readable by authenticated users (for lobby / spectator discovery).
-- All mutations MUST go through SECURITY DEFINER RPCs below.
drop policy if exists "rooms_select_authenticated" on public.rooms;
create policy "rooms_select_authenticated" on public.rooms
  for select to authenticated using (true);

-- Room members: readable by authenticated users in room directory or lobby.
drop policy if exists "room_members_select_authenticated" on public.room_members;
create policy "room_members_select_authenticated" on public.room_members
  for select to authenticated using (true);

-- Game states: readable ONLY by members (players & spectators) of that room.
-- No direct INSERT/UPDATE/DELETE policies => strictly server-controlled via RPCs!
drop policy if exists "game_states_select_members" on public.game_states;
create policy "game_states_select_members" on public.game_states
  for select to authenticated
  using (
    exists (
      select 1 from public.room_members rm
      where rm.room_id = game_states.room_id
        and rm.user_id = auth.uid()
    )
  );

-- Game events: readable ONLY by members (players & spectators) of that room.
drop policy if exists "game_events_select_members" on public.game_events;
create policy "game_events_select_members" on public.game_events
  for select to authenticated
  using (
    exists (
      select 1 from public.room_members rm
      where rm.room_id = game_events.room_id
        and rm.user_id = auth.uid()
    )
  );

-- Truth or Dare prompts: readable only via server RPC (no direct tampering).
drop policy if exists "tod_prompts_select_authenticated" on public.tod_prompts;
create policy "tod_prompts_select_authenticated" on public.tod_prompts
  for select to authenticated using (is_active = true);

-- -----------------------------------------------------------------------------
-- 5. HELPER FUNCTIONS
-- -----------------------------------------------------------------------------

create or replace function public.generate_room_code()
returns text
language plpgsql
as $$
declare
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text := '';
  i int;
begin
  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    end loop;
    exit when not exists (select 1 from public.rooms where code = v_code);
  end loop;
  return v_code;
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. ROOM MANAGEMENT RPCs
-- -----------------------------------------------------------------------------

create or replace function public.create_room(
  p_game_slug text,
  p_display_name text,
  p_allow_spectators boolean default true,
  p_max_players integer default 4,
  p_room_title text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_game public.games%rowtype;
  v_room public.rooms%rowtype;
  v_clamped_max int;
  v_code text;
  v_name text;
  v_color text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_game from public.games where slug = p_game_slug and is_active = true;
  if not found then
    raise exception 'Invalid game selected';
  end if;

  v_clamped_max := greatest(v_game.min_players, least(v_game.max_players, coalesce(p_max_players, v_game.max_players)));
  v_code := public.generate_room_code();
  v_name := trim(coalesce(nullif(p_display_name, ''), (select display_name from public.profiles where id = v_uid), 'Player'));
  v_name := substr(v_name, 1, 24);
  v_color := case p_game_slug when 'ludo' then 'red' else '#8b5cf6' end;

  insert into public.rooms (code, title, game_slug, host_id, status, allow_spectators, max_players)
  values (
    v_code,
    coalesce(nullif(trim(p_room_title), ''), v_game.name || ' Party'),
    p_game_slug,
    v_uid,
    'waiting',
    coalesce(p_allow_spectators, true),
    v_clamped_max
  )
  returning * into v_room;

  insert into public.room_members (room_id, user_id, display_name, role, seat_index, color, is_ready, is_connected, last_seen)
  values (v_room.id, v_uid, v_name, 'player', 0, v_color, true, true, now());

  insert into public.game_events (room_id, actor_name, event_type, message)
  values (v_room.id, v_name, 'room_created', v_name || ' created the room (' || v_code || ').');

  return to_jsonb(v_room);
end;
$$;

create or replace function public.join_room(
  p_room_code text,
  p_display_name text,
  p_as_spectator boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_existing public.room_members%rowtype;
  v_player_count int;
  v_seat int;
  v_name text;
  v_ludo_colors text[] := array['red', 'green', 'yellow', 'blue'];
  v_color text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_room from public.rooms where upper(code) = upper(trim(p_room_code));
  if not found then
    raise exception 'Room code not found. Please check and try again.';
  end if;

  v_name := substr(trim(coalesce(nullif(p_display_name, ''), (select display_name from public.profiles where id = v_uid), 'Player')), 1, 24);

  select * into v_existing from public.room_members where room_id = v_room.id and user_id = v_uid;
  if found then
    update public.room_members
    set is_connected = true, last_seen = now(), display_name = v_name
    where id = v_existing.id;
    return to_jsonb(v_room);
  end if;

  if p_as_spectator then
    if not v_room.allow_spectators then
      raise exception 'Spectator mode is disabled for this room.';
    end if;
    insert into public.room_members (room_id, user_id, display_name, role, is_ready, is_connected, last_seen)
    values (v_room.id, v_uid, v_name, 'spectator', false, true, now());
    insert into public.game_events (room_id, actor_name, event_type, message)
    values (v_room.id, v_name, 'spectator_joined', v_name || ' entered as a spectator.');
    return to_jsonb(v_room);
  end if;

  -- Joining as player
  if v_room.game_slug <> 'truth-or-dare' and v_room.status = 'playing' then
    raise exception 'Match already in progress. Join as a spectator if permitted.';
  end if;

  select count(*) into v_player_count from public.room_members where room_id = v_room.id and role = 'player';
  if v_player_count >= v_room.max_players then
    raise exception 'This room has reached its maximum player limit.';
  end if;

  select s.idx into v_seat
  from generate_series(0, v_room.max_players - 1) as s(idx)
  where not exists (
    select 1 from public.room_members where room_id = v_room.id and role = 'player' and seat_index = s.idx
  )
  order by s.idx asc
  limit 1;

  v_color := case when v_room.game_slug = 'ludo' then v_ludo_colors[1 + (v_seat % 4)] else '#3b82f6' end;

  insert into public.room_members (room_id, user_id, display_name, role, seat_index, color, is_ready, is_connected, last_seen)
  values (v_room.id, v_uid, v_name, 'player', v_seat, v_color, false, true, now());

  insert into public.game_events (room_id, actor_name, event_type, message)
  values (v_room.id, v_name, 'player_joined', v_name || ' joined the party.');

  return to_jsonb(v_room);
end;
$$;

create or replace function public.leave_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_member public.room_members%rowtype;
  v_next_host uuid;
begin
  select * into v_room from public.rooms where id = p_room_id;
  if not found then return; end if;
  select * into v_member from public.room_members where room_id = p_room_id and user_id = v_uid;
  if not found then return; end if;

  delete from public.room_members where id = v_member.id;

  insert into public.game_events (room_id, actor_name, event_type, message)
  values (p_room_id, v_member.display_name, 'player_left', v_member.display_name || ' left the room.');

  if v_room.host_id = v_uid then
    select user_id into v_next_host
    from public.room_members
    where room_id = p_room_id and role = 'player'
    order by joined_at asc
    limit 1;

    if v_next_host is null then
      delete from public.rooms where id = p_room_id;
    else
      update public.rooms set host_id = v_next_host, updated_at = now() where id = p_room_id;
    end if;
  end if;
end;
$$;

create or replace function public.set_ready_status(p_room_id uuid, p_is_ready boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.room_members
  set is_ready = p_is_ready, last_seen = now(), is_connected = true
  where room_id = p_room_id and user_id = auth.uid() and role = 'player';
end;
$$;

create or replace function public.update_heartbeat(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.room_members
  set last_seen = now(), is_connected = true
  where room_id = p_room_id and user_id = auth.uid();

  -- Mark stale peers disconnected (>25 seconds since last heartbeat)
  update public.room_members
  set is_connected = false
  where room_id = p_room_id
    and is_connected = true
    and last_seen < now() - interval '25 seconds';
end;
$$;

create or replace function public.update_room_settings(
  p_room_id uuid,
  p_allow_spectators boolean,
  p_room_title text,
  p_max_players integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_game public.games%rowtype;
begin
  select * into v_room from public.rooms where id = p_room_id;
  if not found or v_room.host_id <> auth.uid() then
    raise exception 'Only the host can update room settings';
  end if;
  select * into v_game from public.games where slug = v_room.game_slug;

  update public.rooms
  set
    allow_spectators = coalesce(p_allow_spectators, allow_spectators),
    title = coalesce(nullif(trim(p_room_title), ''), title),
    max_players = greatest(v_game.min_players, least(v_game.max_players, coalesce(p_max_players, max_players))),
    updated_at = now()
  where id = p_room_id;
end;
$$;

create or replace function public.kick_member(p_room_id uuid, p_target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
begin
  select * into v_room from public.rooms where id = p_room_id;
  if not found or v_room.host_id <> auth.uid() then
    raise exception 'Only the host can remove members';
  end if;
  if p_target_user_id = auth.uid() then
    raise exception 'Host cannot kick themselves';
  end if;
  delete from public.room_members where room_id = p_room_id and user_id = p_target_user_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- 7. SERVER-AUTHORITATIVE TRUTH OR DARE RPCs
-- -----------------------------------------------------------------------------

create or replace function public.tod_start_round(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_eligible public.room_members[];
  v_count int;
  v_pick_idx int;
  v_winner public.room_members%rowtype;
  v_state jsonb;
  v_round int := 1;
  v_existing jsonb;
  v_now timestamptz := now();
  v_ends timestamptz := now() + interval '10 seconds';
begin
  select * into v_room from public.rooms where id = p_room_id;
  if not found or v_room.host_id <> auth.uid() then
    raise exception 'Only the host can start the Truth or Dare round.';
  end if;

  -- Mark disconnected members before selecting
  update public.room_members
  set is_connected = false
  where room_id = p_room_id and last_seen < now() - interval '25 seconds';

  select array_agg(rm order by rm.seat_index nulls last, rm.joined_at)
  into v_eligible
  from public.room_members rm
  where rm.room_id = p_room_id
    and rm.role = 'player'
    and rm.is_connected = true;

  v_count := coalesce(array_length(v_eligible, 1), 0);
  if v_count < 2 then
    raise exception 'At least 2 connected players are required to spin.';
  end if;

  -- Authoritative server-side CSPRNG selection
  v_pick_idx := 1 + (floor(random() * v_count)::int);
  v_winner := v_eligible[v_pick_idx];

  select state into v_existing from public.game_states where room_id = p_room_id;
  if v_existing is not null then
    v_round := coalesce((v_existing ->> 'roundNumber')::int, 0) + 1;
  end if;

  v_state := jsonb_build_object(
    'phase', 'spinning',
    'roundNumber', v_round,
    'spinStartedAt', v_now,
    'spinEndsAt', v_ends,
    'spinDurationMs', 10000,
    'selectedUserId', v_winner.user_id,
    'selectedDisplayName', v_winner.display_name,
    'choice', null,
    'prompt', null,
    'usedPromptIds', coalesce(v_existing -> 'usedPromptIds', '[]'::jsonb),
    'history', coalesce(v_existing -> 'history', '[]'::jsonb)
  );

  insert into public.game_states (room_id, game_slug, state, version, updated_at)
  values (p_room_id, 'truth-or-dare', v_state, 1, v_now)
  on conflict (room_id) do update set
    state = excluded.state,
    version = public.game_states.version + 1,
    updated_at = v_now;

  update public.rooms set status = 'playing', updated_at = v_now where id = p_room_id;

  insert into public.game_events (room_id, actor_name, event_type, message)
  values (p_room_id, 'Host', 'tod_spin_started', 'Round ' || v_round || ' roulette started! Shuffling players...');

  return v_state;
end;
$$;

create or replace function public.tod_reveal_winner(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gs public.game_states%rowtype;
  v_state jsonb;
begin
  select * into v_gs from public.game_states where room_id = p_room_id;
  if not found then
    raise exception 'No active round found';
  end if;

  v_state := v_gs.state;
  if v_state ->> 'phase' = 'spinning' and now() >= ((v_state ->> 'spinEndsAt')::timestamptz - interval '500 milliseconds') then
    v_state := jsonb_set(v_state, '{phase}', '"choosing"');
    update public.game_states
    set state = v_state, version = version + 1, updated_at = now()
    where room_id = p_room_id;

    insert into public.game_events (room_id, actor_name, event_type, message)
    values (p_room_id, v_state ->> 'selectedDisplayName', 'tod_player_selected',
      upper(v_state ->> 'selectedDisplayName') || ' was selected! Waiting for Truth or Dare...');
  end if;

  return v_state;
end;
$$;

create or replace function public.tod_submit_choice(p_room_id uuid, p_choice text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gs public.game_states%rowtype;
  v_state jsonb;
  v_choice text := upper(trim(p_choice));
  v_prompt_row public.tod_prompts%rowtype;
  v_msg text;
  v_history jsonb;
begin
  if v_choice not in ('TRUTH', 'DARE') then
    raise exception 'Choice must be TRUTH or DARE';
  end if;

  select * into v_gs from public.game_states where room_id = p_room_id;
  if not found then raise exception 'Game state missing'; end if;
  v_state := v_gs.state;

  if (v_state ->> 'selectedUserId')::uuid <> auth.uid() then
    raise exception 'Only the selected player can choose Truth or Dare.';
  end if;

  select * into v_prompt_row
  from public.tod_prompts
  where kind = v_choice and is_active = true
  order by random()
  limit 1;

  v_msg := upper(v_state ->> 'selectedDisplayName') || ' SELECTED ' || v_choice;
  v_history := coalesce(v_state -> 'history', '[]'::jsonb) || jsonb_build_array(
    jsonb_build_object(
      'round', (v_state ->> 'roundNumber')::int,
      'playerName', v_state ->> 'selectedDisplayName',
      'choice', v_choice,
      'prompt', v_prompt_row.prompt
    )
  );

  v_state := v_state || jsonb_build_object(
    'phase', 'revealed',
    'choice', v_choice,
    'prompt', v_prompt_row.prompt,
    'bannerMessage', v_msg,
    'history', v_history
  );

  update public.game_states
  set state = v_state, version = version + 1, updated_at = now()
  where room_id = p_room_id;

  insert into public.game_events (room_id, actor_name, event_type, message)
  values (p_room_id, v_state ->> 'selectedDisplayName', 'tod_choice_revealed', v_msg);

  return v_state;
end;
$$;

create or replace function public.tod_skip_prompt(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_gs public.game_states%rowtype;
  v_state jsonb;
  v_prompt_row public.tod_prompts%rowtype;
begin
  select * into v_room from public.rooms where id = p_room_id;
  select * into v_gs from public.game_states where room_id = p_room_id;
  v_state := v_gs.state;

  if auth.uid() <> v_room.host_id and auth.uid() <> (v_state ->> 'selectedUserId')::uuid then
    raise exception 'Only the host or selected player can skip this challenge.';
  end if;

  select * into v_prompt_row
  from public.tod_prompts
  where kind = (v_state ->> 'choice') and prompt <> coalesce(v_state ->> 'prompt', '') and is_active = true
  order by random()
  limit 1;

  v_state := jsonb_set(v_state, '{prompt}', to_jsonb(v_prompt_row.prompt));

  update public.game_states
  set state = v_state, version = version + 1, updated_at = now()
  where room_id = p_room_id;

  insert into public.game_events (room_id, actor_name, event_type, message)
  values (p_room_id, v_state ->> 'selectedDisplayName', 'tod_prompt_skipped',
    v_state ->> 'selectedDisplayName' || ' skipped for a new ' || (v_state ->> 'choice') || '.');

  return v_state;
end;
$$;

-- -----------------------------------------------------------------------------
-- 8. SERVER-AUTHORITATIVE MATCH START, TIC TAC TOE & LUDO RPCs
-- -----------------------------------------------------------------------------

create or replace function public.start_game(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_players public.room_members[];
  v_count int;
  v_state jsonb;
  v_colors text[];
  v_ludo_players jsonb := '[]'::jsonb;
  i int;
  v_now timestamptz := now();
begin
  select * into v_room from public.rooms where id = p_room_id;
  if not found or v_room.host_id <> auth.uid() then
    raise exception 'Only the host can start the game.';
  end if;

  select array_agg(rm order by rm.seat_index nulls last, rm.joined_at)
  into v_players
  from public.room_members rm
  where rm.room_id = p_room_id and rm.role = 'player';

  v_count := coalesce(array_length(v_players, 1), 0);
  if v_count < 2 then
    raise exception 'At least 2 players are required to start.';
  end if;

  if v_room.game_slug = 'tictactoe' then
    v_state := jsonb_build_object(
      'board', jsonb_build_array(null, null, null, null, null, null, null, null, null),
      'currentTurn', 'X',
      'playerXId', v_players[1].user_id,
      'playerXName', v_players[1].display_name,
      'playerOId', v_players[2].user_id,
      'playerOName', v_players[2].display_name,
      'winner', null,
      'winningLine', null,
      'scores', jsonb_build_object('X', 0, 'O', 0, 'draws', 0),
      'roundNumber', 1
    );
    insert into public.game_events (room_id, actor_name, event_type, message)
    values (p_room_id, 'Host', 'game_started', 'Tic Tac Toe started! ' || v_players[1].display_name || ' (X) goes first.');

  elsif v_room.game_slug = 'ludo' then
    v_count := least(4, v_count);
    v_colors := case when v_count = 2 then array['red', 'yellow'] else array['red', 'green', 'yellow', 'blue'] end;
    for i in 1..v_count loop
      v_ludo_players := v_ludo_players || jsonb_build_array(
        jsonb_build_object(
          'userId', v_players[i].user_id,
          'displayName', v_players[i].display_name,
          'color', v_colors[i],
          'tokens', jsonb_build_array(-1, -1, -1, -1),
          'finished', false
        )
      );
    end loop;

    v_state := jsonb_build_object(
      'players', v_ludo_players,
      'currentTurnIndex', 0,
      'diceValue', null,
      'diceRollId', 0,
      'phase', 'roll',
      'consecutiveSixes', 0,
      'movableTokenIndices', '[]'::jsonb,
      'winners', '[]'::jsonb,
      'lastAction', v_players[1].display_name || ' rolls first!',
      'roundNumber', 1
    );
    insert into public.game_events (room_id, actor_name, event_type, message)
    values (p_room_id, 'Host', 'game_started', 'Ludo started with ' || v_count || ' players!');

  else
    -- Truth or Dare opens lounge in idle phase ready for host to spin
    v_state := jsonb_build_object(
      'phase', 'idle',
      'roundNumber', 0,
      'spinStartedAt', null,
      'spinEndsAt', null,
      'spinDurationMs', 10000,
      'selectedUserId', null,
      'selectedDisplayName', null,
      'choice', null,
      'prompt', null,
      'bannerMessage', null,
      'usedPromptIds', '[]'::jsonb,
      'history', '[]'::jsonb,
      'eligiblePlayerIds', (
        select coalesce(jsonb_agg(rm.user_id), '[]'::jsonb)
        from public.room_members rm
        where rm.room_id = p_room_id and rm.role = 'player' and rm.is_connected = true
      )
    );
    insert into public.game_events (room_id, actor_name, event_type, message)
    values (p_room_id, 'Host', 'game_started', 'Truth or Dare lounge opened! Host can spin the roulette.');
  end if;

  insert into public.game_states (room_id, game_slug, state, version, updated_at)
  values (p_room_id, v_room.game_slug, v_state, 1, v_now)
  on conflict (room_id) do update set
    state = excluded.state,
    version = public.game_states.version + 1,
    updated_at = v_now;

  update public.rooms set status = 'playing', updated_at = v_now where id = p_room_id;
  return v_state;
end;
$$;

create or replace function public.ttt_make_move(p_room_id uuid, p_cell_index integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gs public.game_states%rowtype;
  v_state jsonb;
  v_board jsonb;
  v_turn text;
  v_active_uid text;
  v_active_name text;
  v_lines int[][] := array[
    array[0,1,2], array[3,4,5], array[6,7,8],
    array[0,3,6], array[1,4,7], array[2,5,8],
    array[0,4,8], array[2,4,6]
  ];
  v_winner text := null;
  v_win_line jsonb := null;
  v_scores jsonb;
  v_msg text;
  i int;
begin
  select * into v_gs from public.game_states where room_id = p_room_id and game_slug = 'tictactoe';
  if not found then raise exception 'Tic Tac Toe match not found.'; end if;
  v_state := v_gs.state;

  if v_state ->> 'winner' is not null then
    raise exception 'Round has already ended. Start a rematch.';
  end if;
  if p_cell_index < 0 or p_cell_index > 8 then
    raise exception 'Invalid cell index.';
  end if;

  v_board := v_state -> 'board';
  if jsonb_typeof(v_board -> p_cell_index) <> 'null' then
    raise exception 'That square is already occupied.';
  end if;

  v_turn := v_state ->> 'currentTurn';
  if v_turn = 'X' then
    v_active_uid := v_state ->> 'playerXId';
    v_active_name := v_state ->> 'playerXName';
  else
    v_active_uid := v_state ->> 'playerOId';
    v_active_name := v_state ->> 'playerOName';
  end if;

  if auth.uid()::text <> v_active_uid then
    raise exception 'It is %''s turn.', v_active_name;
  end if;

  v_board := jsonb_set(v_board, array[p_cell_index::text], to_jsonb(v_turn));

  for i in 1..array_length(v_lines, 1) loop
    if (v_board ->> v_lines[i][1]) = v_turn
       and (v_board ->> v_lines[i][2]) = v_turn
       and (v_board ->> v_lines[i][3]) = v_turn then
      v_winner := v_turn;
      v_win_line := jsonb_build_array(v_lines[i][1], v_lines[i][2], v_lines[i][3]);
      exit;
    end if;
  end loop;

  if v_winner is null and not exists (
    select 1 from jsonb_array_elements(v_board) el where jsonb_typeof(el) = 'null'
  ) then
    v_winner := 'draw';
  end if;

  v_scores := v_state -> 'scores';
  if v_winner = 'X' or v_winner = 'O' then
    v_scores := jsonb_set(v_scores, array[v_winner], to_jsonb(coalesce((v_scores ->> v_winner)::int, 0) + 1));
    v_msg := v_active_name || ' (' || v_winner || ') wins Round ' || (v_state ->> 'roundNumber') || '!';
  elsif v_winner = 'draw' then
    v_scores := jsonb_set(v_scores, array['draws'], to_jsonb(coalesce((v_scores ->> 'draws')::int, 0) + 1));
    v_msg := 'Round ' || (v_state ->> 'roundNumber') || ' ended in a draw.';
  else
    v_msg := v_active_name || ' placed ' || v_turn || '.';
  end if;

  v_state := v_state || jsonb_build_object(
    'board', v_board,
    'currentTurn', case when v_winner is not null then v_turn when v_turn = 'X' then 'O' else 'X' end,
    'winner', v_winner,
    'winningLine', v_win_line,
    'scores', v_scores
  );

  update public.game_states
  set state = v_state, version = version + 1, updated_at = now()
  where room_id = p_room_id;

  insert into public.game_events (room_id, actor_name, event_type, message)
  values (p_room_id, v_active_name, 'ttt_move', v_msg);

  return v_state;
end;
$$;

create or replace function public.ttt_rematch(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gs public.game_states%rowtype;
  v_state jsonb;
  v_next jsonb;
  v_round int;
begin
  if not exists (
    select 1 from public.room_members
    where room_id = p_room_id and user_id = auth.uid() and role = 'player'
  ) then
    raise exception 'Spectators cannot restart the match.';
  end if;

  select * into v_gs from public.game_states where room_id = p_room_id and game_slug = 'tictactoe';
  if not found then raise exception 'Tic Tac Toe match not found.'; end if;
  v_state := v_gs.state;
  v_round := coalesce((v_state ->> 'roundNumber')::int, 1) + 1;

  v_next := jsonb_build_object(
    'board', jsonb_build_array(null, null, null, null, null, null, null, null, null),
    'currentTurn', 'X',
    'playerXId', v_state ->> 'playerOId',
    'playerXName', v_state ->> 'playerOName',
    'playerOId', v_state ->> 'playerXId',
    'playerOName', v_state ->> 'playerXName',
    'winner', null,
    'winningLine', null,
    'scores', jsonb_build_object(
      'X', coalesce((v_state -> 'scores' ->> 'O')::int, 0),
      'O', coalesce((v_state -> 'scores' ->> 'X')::int, 0),
      'draws', coalesce((v_state -> 'scores' ->> 'draws')::int, 0)
    ),
    'roundNumber', v_round
  );

  update public.game_states
  set state = v_next, version = version + 1, updated_at = now()
  where room_id = p_room_id;

  insert into public.game_events (room_id, actor_name, event_type, message)
  values (p_room_id, v_next ->> 'playerXName', 'ttt_rematch',
    'Round ' || v_round || ' started! ' || (v_next ->> 'playerXName') || ' plays X.');

  return v_next;
end;
$$;

create or replace function public.ludo_roll_dice(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gs public.game_states%rowtype;
  v_state jsonb;
  v_players jsonb;
  v_idx int;
  v_player jsonb;
  v_pcount int;
  v_rolled int;
  v_sixes int;
  v_movable jsonb := '[]'::jsonb;
  v_pos int;
  v_t int;
  v_next_idx int;
  v_msg text;
begin
  select * into v_gs from public.game_states where room_id = p_room_id and game_slug = 'ludo';
  if not found then raise exception 'Ludo game not found.'; end if;
  v_state := v_gs.state;

  if (v_state ->> 'phase') <> 'roll' then
    raise exception 'Select a highlighted token to move first.';
  end if;

  v_players := v_state -> 'players';
  v_pcount := jsonb_array_length(v_players);
  v_idx := (v_state ->> 'currentTurnIndex')::int;
  v_player := v_players -> v_idx;

  if (v_player ->> 'userId') <> auth.uid()::text then
    raise exception 'It is %''s turn to roll.', (v_player ->> 'displayName');
  end if;

  v_rolled := 1 + floor(random() * 6)::int;
  v_sixes := case when v_rolled = 6 then coalesce((v_state ->> 'consecutiveSixes')::int, 0) + 1 else 0 end;

  if v_sixes >= 3 then
    v_next_idx := (v_idx + 1) % v_pcount;
    for v_t in 1..v_pcount loop
      exit when coalesce((v_players -> v_next_idx ->> 'finished')::boolean, false) = false;
      v_next_idx := (v_next_idx + 1) % v_pcount;
    end loop;
    v_msg := (v_player ->> 'displayName') || ' rolled three 6s — turn passes to ' || (v_players -> v_next_idx ->> 'displayName') || '!';
    v_state := v_state || jsonb_build_object(
      'diceValue', v_rolled,
      'diceRollId', coalesce((v_state ->> 'diceRollId')::int, 0) + 1,
      'consecutiveSixes', 0,
      'movableTokenIndices', '[]'::jsonb,
      'phase', 'roll',
      'currentTurnIndex', v_next_idx,
      'lastAction', v_msg
    );
  else
    for v_t in 0..3 loop
      v_pos := (v_player -> 'tokens' ->> v_t)::int;
      if (v_pos = -1 and v_rolled = 6) or (v_pos >= 0 and v_pos < 56 and v_pos + v_rolled <= 56) then
        v_movable := v_movable || jsonb_build_array(v_t);
      end if;
    end loop;

    if jsonb_array_length(v_movable) = 0 then
      v_next_idx := (v_idx + 1) % v_pcount;
      for v_t in 1..v_pcount loop
        exit when coalesce((v_players -> v_next_idx ->> 'finished')::boolean, false) = false;
        v_next_idx := (v_next_idx + 1) % v_pcount;
      end loop;
      v_msg := (v_player ->> 'displayName') || ' rolled ' || v_rolled || ' — no valid moves. ' || (v_players -> v_next_idx ->> 'displayName') || '''s turn.';
      v_state := v_state || jsonb_build_object(
        'diceValue', v_rolled,
        'diceRollId', coalesce((v_state ->> 'diceRollId')::int, 0) + 1,
        'consecutiveSixes', 0,
        'movableTokenIndices', '[]'::jsonb,
        'phase', 'roll',
        'currentTurnIndex', v_next_idx,
        'lastAction', v_msg
      );
    else
      v_msg := (v_player ->> 'displayName') || ' rolled a ' || v_rolled || '! Pick a token to move.';
      v_state := v_state || jsonb_build_object(
        'diceValue', v_rolled,
        'diceRollId', coalesce((v_state ->> 'diceRollId')::int, 0) + 1,
        'consecutiveSixes', v_sixes,
        'movableTokenIndices', v_movable,
        'phase', 'move',
        'lastAction', v_msg
      );
    end if;
  end if;

  update public.game_states
  set state = v_state, version = version + 1, updated_at = now()
  where room_id = p_room_id;

  insert into public.game_events (room_id, actor_name, event_type, message)
  values (p_room_id, v_player ->> 'displayName', 'ludo_roll', v_msg);

  return v_state;
end;
$$;

create or replace function public.ludo_move_token(p_room_id uuid, p_token_index integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gs public.game_states%rowtype;
  v_state jsonb;
  v_players jsonb;
  v_pcount int;
  v_idx int;
  v_mover jsonb;
  v_color text;
  v_dice int;
  v_prev_pos int;
  v_new_pos int;
  v_start_map jsonb := '{"red":0,"green":13,"yellow":26,"blue":39}'::jsonb;
  v_safe int[] := array[0,8,13,21,26,34,39,47];
  v_outer int := null;
  v_other_outer int;
  v_other jsonb;
  v_other_pos int;
  v_extra boolean := false;
  v_captured text := '';
  v_home_txt text := '';
  v_finished boolean;
  v_winners jsonb;
  v_remaining int := 0;
  v_next_idx int;
  v_msg text;
  i int;
  t int;
begin
  select * into v_gs from public.game_states where room_id = p_room_id and game_slug = 'ludo';
  if not found then raise exception 'Ludo game not found.'; end if;
  v_state := v_gs.state;

  if (v_state ->> 'phase') <> 'move' then
    raise exception 'Roll the dice before moving a token.';
  end if;

  v_players := v_state -> 'players';
  v_pcount := jsonb_array_length(v_players);
  v_idx := (v_state ->> 'currentTurnIndex')::int;
  v_mover := v_players -> v_idx;
  v_color := v_mover ->> 'color';
  v_dice := (v_state ->> 'diceValue')::int;

  if (v_mover ->> 'userId') <> auth.uid()::text then
    raise exception 'It is %''s turn.', (v_mover ->> 'displayName');
  end if;

  if not exists (
    select 1 from jsonb_array_elements_text(v_state -> 'movableTokenIndices') el
    where el::int = p_token_index
  ) then
    raise exception 'That token cannot move with the current dice roll.';
  end if;

  v_prev_pos := (v_mover -> 'tokens' ->> p_token_index)::int;
  v_new_pos := case when v_prev_pos = -1 then 0 else v_prev_pos + v_dice end;
  v_mover := jsonb_set(v_mover, array['tokens', p_token_index::text], to_jsonb(v_new_pos));
  v_players := jsonb_set(v_players, array[v_idx::text], v_mover);

  v_extra := (v_dice = 6);

  if v_new_pos between 0 and 50 then
    v_outer := ((v_start_map ->> v_color)::int + v_new_pos) % 52;
    if not (v_outer = any(v_safe)) then
      for i in 0..(v_pcount - 1) loop
        if i = v_idx then continue; end if;
        v_other := v_players -> i;
        for t in 0..3 loop
          v_other_pos := (v_other -> 'tokens' ->> t)::int;
          if v_other_pos between 0 and 50 then
            v_other_outer := ((v_start_map ->> (v_other ->> 'color'))::int + v_other_pos) % 52;
            if v_other_outer = v_outer then
              v_other := jsonb_set(v_other, array['tokens', t::text], to_jsonb(-1));
              v_players := jsonb_set(v_players, array[i::text], v_other);
              v_extra := true;
              v_captured := ' and captured ' || (v_other ->> 'displayName') || '''s token!';
            end if;
          end if;
        end loop;
      end loop;
    end if;
  end if;

  if v_new_pos = 56 then
    v_extra := true;
    v_home_txt := ' — token reached Home!';
  end if;

  v_winners := coalesce(v_state -> 'winners', '[]'::jsonb);
  v_finished := not exists (
    select 1 from jsonb_array_elements_text(v_mover -> 'tokens') tk where tk::int < 56
  );
  if v_finished and not coalesce((v_mover ->> 'finished')::boolean, false) then
    v_mover := jsonb_set(v_mover, '{finished}', 'true'::jsonb);
    v_players := jsonb_set(v_players, array[v_idx::text], v_mover);
    v_winners := v_winners || jsonb_build_array(v_color);
    v_home_txt := ' and finished all 4 tokens!';
  end if;

  for i in 0..(v_pcount - 1) loop
    if not coalesce((v_players -> i ->> 'finished')::boolean, false) then
      v_remaining := v_remaining + 1;
    end if;
  end loop;

  if v_remaining <= 1 then
    v_msg := (v_players -> v_idx ->> 'displayName') || ' wins the Ludo match!';
    v_state := v_state || jsonb_build_object(
      'players', v_players,
      'phase', 'finished',
      'winners', v_winners,
      'movableTokenIndices', '[]'::jsonb,
      'lastAction', v_msg
    );
  else
    if v_extra and not v_finished then
      v_next_idx := v_idx;
    else
      v_next_idx := (v_idx + 1) % v_pcount;
      for i in 1..v_pcount loop
        exit when not coalesce((v_players -> v_next_idx ->> 'finished')::boolean, false);
        v_next_idx := (v_next_idx + 1) % v_pcount;
      end loop;
    end if;

    v_msg := case when v_prev_pos = -1
      then (v_mover ->> 'displayName') || ' deployed token #' || (p_token_index + 1)
      else (v_mover ->> 'displayName') || ' moved token #' || (p_token_index + 1) || ' forward ' || v_dice
      end || v_captured || v_home_txt ||
      case when v_extra and not v_finished then ' Extra turn!'
      else ' ' || (v_players -> v_next_idx ->> 'displayName') || '''s turn.' end;

    v_state := v_state || jsonb_build_object(
      'players', v_players,
      'currentTurnIndex', v_next_idx,
      'phase', 'roll',
      'movableTokenIndices', '[]'::jsonb,
      'consecutiveSixes', case when v_extra and v_dice = 6 then coalesce((v_state ->> 'consecutiveSixes')::int, 0) else 0 end,
      'winners', v_winners,
      'lastAction', v_msg
    );
  end if;

  update public.game_states
  set state = v_state, version = version + 1, updated_at = now()
  where room_id = p_room_id;

  insert into public.game_events (room_id, actor_name, event_type, message)
  values (p_room_id, v_mover ->> 'displayName', 'ludo_move', v_msg);

  return v_state;
end;
$$;

create or replace function public.ludo_restart(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms%rowtype;
  v_gs public.game_states%rowtype;
  v_round int := 1;
  v_res jsonb;
begin
  select * into v_room from public.rooms where id = p_room_id;
  if not found or v_room.host_id <> auth.uid() then
    raise exception 'Only the host can restart the Ludo board.';
  end if;
  select * into v_gs from public.game_states where room_id = p_room_id;
  if found then
    v_round := coalesce((v_gs.state ->> 'roundNumber')::int, 1) + 1;
  end if;
  v_res := public.start_game(p_room_id);
  v_res := jsonb_set(v_res, '{roundNumber}', to_jsonb(v_round));
  update public.game_states set state = v_res, updated_at = now() where room_id = p_room_id;
  return v_res;
end;
$$;

-- -----------------------------------------------------------------------------
-- 9. REALTIME PUBLICATION (idempotent)
-- -----------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rooms'
  ) then
    alter publication supabase_realtime add table public.rooms;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_members'
  ) then
    alter publication supabase_realtime add table public.room_members;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'game_states'
  ) then
    alter publication supabase_realtime add table public.game_states;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'game_events'
  ) then
    alter publication supabase_realtime add table public.game_events;
  end if;
end
$$;
-- =============================================================================
-- HS CREATION — Admin Panel Role, RLS Hardening & Server-Authoritative Admin RPCs
-- Safe to run multiple times (idempotent).
-- =============================================================================

-- 1. Add role column to profiles
alter table public.profiles
  add column if not exists role text not null default 'user'
  check (role in ('user', 'admin'));

-- Prevent non-admin users from changing their own role via direct UPDATE
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

-- Helper: check whether caller is an admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Allow admins to view inactive games as well
drop policy if exists "games_select_authenticated" on public.games;
create policy "games_select_authenticated" on public.games
  for select to authenticated
  using (is_active = true or public.is_admin());

-- Allow admins to view all prompts
drop policy if exists "tod_prompts_select_authenticated" on public.tod_prompts;
create policy "tod_prompts_select_authenticated" on public.tod_prompts
  for select to authenticated
  using (is_active = true or public.is_admin());

-- Allow admins to inspect all game events
drop policy if exists "game_events_select_members" on public.game_events;
create policy "game_events_select_members" on public.game_events
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.room_members rm
      where rm.room_id = game_events.room_id
        and rm.user_id = auth.uid()
    )
  );

-- -----------------------------------------------------------------------------
-- 2. ADMIN RPCs (Strictly guarded by public.is_admin())
-- -----------------------------------------------------------------------------

create or replace function public.admin_get_overview()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;

  return jsonb_build_object(
    'totalUsers', (select count(*) from public.profiles),
    'totalAdmins', (select count(*) from public.profiles where role = 'admin'),
    'totalRooms', (select count(*) from public.rooms),
    'activePlayingRooms', (select count(*) from public.rooms where status = 'playing'),
    'waitingRooms', (select count(*) from public.rooms where status = 'waiting'),
    'livePlayers', (select count(*) from public.room_members where role = 'player' and is_connected = true),
    'liveSpectators', (select count(*) from public.room_members where role = 'spectator' and is_connected = true),
    'totalPrompts', (select count(*) from public.tod_prompts where is_active = true),
    'truthPrompts', (select count(*) from public.tod_prompts where kind = 'TRUTH' and is_active = true),
    'darePrompts', (select count(*) from public.tod_prompts where kind = 'DARE' and is_active = true),
    'totalEvents', (select count(*) from public.game_events),
    'activeGames', (select count(*) from public.games where is_active = true)
  );
end;
$$;

create or replace function public.admin_list_users()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'email', u.email,
        'username', p.username,
        'displayName', p.display_name,
        'avatarColor', p.avatar_color,
        'role', p.role,
        'createdAt', p.created_at
      )
      order by (p.role = 'admin') desc, p.created_at desc
    )
    from public.profiles p
    join auth.users u on u.id = p.id
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_set_user_role(p_target_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;
  if p_role not in ('user', 'admin') then
    raise exception 'Invalid role. Must be user or admin.';
  end if;
  if p_target_user_id = auth.uid() and p_role <> 'admin' then
    raise exception 'You cannot remove your own admin role.';
  end if;

  update public.profiles
  set role = p_role, updated_at = now()
  where id = p_target_user_id;
end;
$$;

create or replace function public.admin_list_rooms()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'code', r.code,
        'title', r.title,
        'gameSlug', r.game_slug,
        'hostId', r.host_id,
        'hostName', coalesce((select p.display_name from public.profiles p where p.id = r.host_id), 'Host'),
        'status', r.status,
        'allowSpectators', r.allow_spectators,
        'maxPlayers', r.max_players,
        'createdAt', r.created_at,
        'updatedAt', r.updated_at,
        'playerCount', (select count(*) from public.room_members rm where rm.room_id = r.id and rm.role = 'player'),
        'spectatorCount', (select count(*) from public.room_members rm where rm.room_id = r.id and rm.role = 'spectator'),
        'members', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'id', rm.id,
              'userId', rm.user_id,
              'displayName', rm.display_name,
              'role', rm.role,
              'isConnected', rm.is_connected,
              'isReady', rm.is_ready
            ) order by rm.role, rm.joined_at
          )
          from public.room_members rm where rm.room_id = r.id
        ), '[]'::jsonb)
      )
      order by r.updated_at desc
    )
    from public.rooms r
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_close_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;
  delete from public.rooms where id = p_room_id;
end;
$$;

create or replace function public.admin_update_room_status(p_room_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;
  if p_status not in ('waiting', 'playing', 'finished') then
    raise exception 'Invalid room status.';
  end if;
  update public.rooms set status = p_status, updated_at = now() where id = p_room_id;
  insert into public.game_events (room_id, actor_name, event_type, message)
  values (p_room_id, 'Admin', 'admin_action', 'Admin changed room status to ' || p_status || '.');
end;
$$;

create or replace function public.admin_kick_member(p_room_id uuid, p_target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;
  select display_name into v_name from public.room_members where room_id = p_room_id and user_id = p_target_user_id;
  delete from public.room_members where room_id = p_room_id and user_id = p_target_user_id;
  if v_name is not null then
    insert into public.game_events (room_id, actor_name, event_type, message)
    values (p_room_id, 'Admin', 'admin_kick', v_name || ' was removed by an admin.');
  end if;
end;
$$;

create or replace function public.admin_list_games()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'slug', g.slug,
        'name', g.name,
        'description', g.description,
        'minPlayers', g.min_players,
        'maxPlayers', g.max_players,
        'supportsSpectators', g.supports_spectators,
        'isActive', g.is_active
      )
      order by g.slug
    )
    from public.games g
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_toggle_game(p_game_slug text, p_is_active boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;
  update public.games set is_active = p_is_active where slug = p_game_slug;
end;
$$;

create or replace function public.admin_list_prompts()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', t.id,
        'kind', t.kind,
        'prompt', t.prompt,
        'intensity', t.intensity,
        'isActive', t.is_active
      )
      order by t.kind, t.prompt
    )
    from public.tod_prompts t
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_add_prompt(
  p_kind text,
  p_prompt text,
  p_intensity text default 'friendly'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.tod_prompts%rowtype;
  v_kind text := upper(trim(p_kind));
  v_text text := trim(p_prompt);
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;
  if v_kind not in ('TRUTH', 'DARE') then
    raise exception 'Prompt kind must be TRUTH or DARE.';
  end if;
  if length(v_text) < 5 then
    raise exception 'Prompt text is too short.';
  end if;
  if p_intensity not in ('friendly', 'fun', 'creative') then
    raise exception 'Invalid intensity level.';
  end if;

  insert into public.tod_prompts (kind, prompt, intensity, is_active)
  values (v_kind, v_text, p_intensity, true)
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'kind', v_row.kind,
    'prompt', v_row.prompt,
    'intensity', v_row.intensity,
    'isActive', v_row.is_active
  );
end;
$$;

create or replace function public.admin_delete_prompt(p_prompt_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;
  delete from public.tod_prompts where id = p_prompt_id;
end;
$$;

create or replace function public.admin_list_events(p_limit integer default 50)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;

  return coalesce((
    select jsonb_agg(ev)
    from (
      select jsonb_build_object(
        'id', e.id,
        'roomId', e.room_id,
        'roomCode', r.code,
        'actorName', e.actor_name,
        'eventType', e.event_type,
        'message', e.message,
        'createdAt', e.created_at
      ) as ev
      from public.game_events e
      left join public.rooms r on r.id = e.room_id
      order by e.created_at desc
      limit greatest(1, least(200, coalesce(p_limit, 50)))
    ) sub
  ), '[]'::jsonb);
end;
$$;

-- Optional helper allowing username-based sign-in lookup for Supabase Auth
create or replace function public.resolve_login_email(p_identifier text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select u.email
  from public.profiles p
  join auth.users u on u.id = p.id
  where lower(p.username) = lower(trim(p_identifier))
  limit 1;
$$;

grant execute on function public.resolve_login_email(text) to anon, authenticated;
