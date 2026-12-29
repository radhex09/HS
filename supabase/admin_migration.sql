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
