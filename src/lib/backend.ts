import type {
  AdminEventRecord,
  AdminGameRecord,
  AdminOverview,
  AdminPromptRecord,
  AdminRoomRecord,
  AnyGameState,
  GameEvent,
  GameSlug,
  GameStateRecord,
  LudoState,
  Room,
  RoomMember,
  RoomSnapshot,
  RoomStatus,
  RoomSummary,
  TicTacToeState,
  TodChoice,
  TruthOrDareState,
  UserProfile,
  UserRole,
} from '../types';
import { GAMES_CATALOG, getGameBySlug } from '../data/gamesCatalog';
import { pickTodPrompt, TOD_PROMPTS } from '../data/todPrompts';
import {
  generateSecureCode,
  hashPassword,
  secureRandomInt,
  verifyPassword,
} from './cryptoAuth';
import {
  createInitialLudoState,
  moveLudoToken,
  rollLudoDice,
} from './ludoEngine';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';
import {
  applyTTTMove,
  createInitialTicTacToeState,
  rematchTicTacToe,
} from './tttEngine';

// -----------------------------------------------------------------------------
// STORAGE KEYS & CROSS-TAB REALTIME BUS (Local Preview Mode)
// -----------------------------------------------------------------------------
const USERS_KEY = 'hs_creation_users_v1';
const SESSION_KEY = 'hs_creation_session_v1';
const STORE_KEY = 'hs_creation_rooms_store_v1';
const PROMPTS_KEY = 'hs_creation_prompts_v1';
const GAMES_OVERRIDE_KEY = 'hs_creation_games_override_v1';
const CHANNEL_NAME = 'hs_creation_realtime_v1';

interface StoredUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarColor: string;
  role?: UserRole;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
}

// Pre-seeded admin account for Local Preview Mode (salted PBKDF2-SHA256 hash ONLY — no plain-text password)
const SEEDED_ADMIN_USER: StoredUser = {
  id: 'hs-admin-4radhex',
  email: 'im.h4rshhh@gmail.com',
  username: '4radhex',
  displayName: '4RADHEX',
  avatarColor: '#a855f7',
  role: 'admin',
  passwordSalt: '0c275f57439247f41f47e8a100c3a31e',
  passwordHash: '5895d3049a25ca74c3b75611d3a2f9e642f9bd538b2d250f7b810eb37028d2ee',
  createdAt: '2026-12-29T00:00:00.000Z',
};

interface LocalStore {
  rooms: Room[];
  members: RoomMember[];
  gameStates: GameStateRecord[];
  events: GameEvent[];
}

const AVATAR_COLORS = ['#8b5cf6', '#3b82f6', '#a855f7', '#06b6d4', '#10b981', '#f43f5e'];

const broadcastChannel =
  typeof window !== 'undefined' && 'BroadcastChannel' in window
    ? new BroadcastChannel(CHANNEL_NAME)
    : null;

type LocalListener = (roomId?: string) => void;
const localListeners = new Set<LocalListener>();

function emitLocalUpdate(roomId?: string) {
  localListeners.forEach((fn) => {
    try {
      fn(roomId);
    } catch {
      // ignore subscriber error
    }
  });
}

function readUsers(): StoredUser[] {
  let users: StoredUser[] = [];
  try {
    const raw = localStorage.getItem(USERS_KEY);
    users = raw ? (JSON.parse(raw) as StoredUser[]) : [];
  } catch {
    users = [];
  }
  const hasAdmin = users.some(
    (u) => u.email.toLowerCase() === SEEDED_ADMIN_USER.email || u.username === SEEDED_ADMIN_USER.username
  );
  if (!hasAdmin) {
    users.unshift(SEEDED_ADMIN_USER);
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }
  return users.map((u) => ({
    ...u,
    role:
      u.role ??
      (u.email.toLowerCase() === SEEDED_ADMIN_USER.email ? 'admin' : 'user'),
  }));
}

function writeUsers(users: StoredUser[]) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function readLocalPrompts(): AdminPromptRecord[] {
  try {
    const raw = localStorage.getItem(PROMPTS_KEY);
    if (raw) return JSON.parse(raw) as AdminPromptRecord[];
  } catch {
    // fall back to defaults
  }
  return TOD_PROMPTS.map((p) => ({
    id: p.id,
    kind: p.kind,
    prompt: p.prompt,
    intensity: p.category,
    isActive: true,
  }));
}

function writeLocalPrompts(prompts: AdminPromptRecord[]) {
  localStorage.setItem(PROMPTS_KEY, JSON.stringify(prompts));
  emitLocalUpdate();
}

function readGamesActiveMap(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(GAMES_OVERRIDE_KEY);
    if (raw) return JSON.parse(raw) as Record<string, boolean>;
  } catch {
    // default all active
  }
  return { tictactoe: true, ludo: true, 'truth-or-dare': true };
}

function writeGamesActiveMap(map: Record<string, boolean>) {
  localStorage.setItem(GAMES_OVERRIDE_KEY, JSON.stringify(map));
  emitLocalUpdate();
}

function readStore(): LocalStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) {
      return { rooms: [], members: [], gameStates: [], events: [] };
    }
    return JSON.parse(raw) as LocalStore;
  } catch {
    return { rooms: [], members: [], gameStates: [], events: [] };
  }
}

function writeStore(store: LocalStore, changedRoomId?: string) {
  localStorage.setItem(STORE_KEY, JSON.stringify(store));
  emitLocalUpdate(changedRoomId);
  broadcastChannel?.postMessage({ type: 'store_updated', roomId: changedRoomId, ts: Date.now() });
}

function toPublicProfile(u: StoredUser): UserProfile {
  return {
    id: u.id,
    email: u.email,
    username: u.username,
    displayName: u.displayName,
    avatarColor: u.avatarColor,
    role: u.role ?? 'user',
    createdAt: u.createdAt,
  };
}

function makeEvent(
  roomId: string,
  eventType: string,
  message: string,
  actorName: string | null = null
): GameEvent {
  return {
    id: crypto.randomUUID(),
    roomId,
    actorName,
    eventType,
    message,
    createdAt: new Date().toISOString(),
  };
}

function pushEvent(store: LocalStore, event: GameEvent) {
  store.events.unshift(event);
  // Keep latest 120 events per room to keep storage fast
  const roomEvents = store.events.filter((e) => e.roomId === event.roomId);
  if (roomEvents.length > 120) {
    const dropIds = new Set(roomEvents.slice(120).map((e) => e.id));
    store.events = store.events.filter((e) => !dropIds.has(e.id));
  }
}

function buildSnapshot(store: LocalStore, roomId: string): RoomSnapshot | null {
  const room = store.rooms.find((r) => r.id === roomId);
  if (!room) return null;
  const members = store.members
    .filter((m) => m.roomId === roomId)
    .sort((a, b) => {
      if (a.role !== b.role) return a.role === 'player' ? -1 : 1;
      return (a.seatIndex ?? 99) - (b.seatIndex ?? 99);
    });
  const gameState = store.gameStates.find((gs) => gs.roomId === roomId) ?? null;
  const events = store.events
    .filter((e) => e.roomId === roomId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 40);
  return { room, members, gameState, events };
}

function upsertGameState(
  store: LocalStore,
  roomId: string,
  gameSlug: GameSlug,
  state: AnyGameState
): GameStateRecord {
  const idx = store.gameStates.findIndex((g) => g.roomId === roomId);
  const now = new Date().toISOString();
  if (idx >= 0) {
    const updated: GameStateRecord = {
      ...store.gameStates[idx],
      state,
      version: store.gameStates[idx].version + 1,
      updatedAt: now,
    };
    store.gameStates[idx] = updated;
    return updated;
  }
  const created: GameStateRecord = {
    roomId,
    gameSlug,
    state,
    version: 1,
    updatedAt: now,
  };
  store.gameStates.push(created);
  return created;
}

// -----------------------------------------------------------------------------
// SUPABASE ROW MAPPERS
// -----------------------------------------------------------------------------
function mapRoom(row: Record<string, unknown>): Room {
  return {
    id: String(row.id),
    code: String(row.code),
    title: String(row.title),
    gameSlug: row.game_slug as GameSlug,
    hostId: String(row.host_id),
    status: row.status as Room['status'],
    allowSpectators: Boolean(row.allow_spectators),
    maxPlayers: Number(row.max_players),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapMember(row: Record<string, unknown>): RoomMember {
  return {
    id: String(row.id),
    roomId: String(row.room_id),
    userId: String(row.user_id),
    displayName: String(row.display_name),
    role: row.role as RoomMember['role'],
    seatIndex: row.seat_index === null ? null : Number(row.seat_index),
    color: row.color ? String(row.color) : null,
    isReady: Boolean(row.is_ready),
    isConnected: Boolean(row.is_connected),
    lastSeen: String(row.last_seen),
    joinedAt: String(row.joined_at),
  };
}

function mapEvent(row: Record<string, unknown>): GameEvent {
  return {
    id: String(row.id),
    roomId: String(row.room_id),
    actorName: row.actor_name ? String(row.actor_name) : null,
    eventType: String(row.event_type),
    message: String(row.message),
    createdAt: String(row.created_at),
  };
}

// -----------------------------------------------------------------------------
// UNIFIED BACKEND SERVICE
// -----------------------------------------------------------------------------
export const backend = {
  isSupabaseMode: isSupabaseConfigured,

  // ---- AUTH ----
  async getCurrentSession(): Promise<UserProfile | null> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { data } = await sb.auth.getUser();
      if (!data.user) return null;
      const { data: profile } = await sb
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();
      if (!profile) {
        return {
          id: data.user.id,
          email: data.user.email ?? '',
          username: (data.user.email ?? 'player').split('@')[0],
          displayName: (data.user.user_metadata?.display_name as string) ?? 'Player',
          avatarColor: '#8b5cf6',
          role: 'user',
          createdAt: data.user.created_at,
        };
      }
      return {
        id: profile.id,
        email: data.user.email ?? '',
        username: profile.username,
        displayName: profile.display_name,
        avatarColor: profile.avatar_color,
        role: (profile.role as UserRole) ?? 'user',
        createdAt: profile.created_at,
      };
    }

    const sessionId = localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY);
    if (!sessionId) return null;
    const users = readUsers();
    const found = users.find((u) => u.id === sessionId);
    return found ? toPublicProfile(found) : null;
  },

  async signUp(params: {
    email: string;
    username: string;
    password: string;
  }): Promise<UserProfile> {
    const email = params.email.trim().toLowerCase();
    const username = params.username.trim();
    const cleanUser = username.toLowerCase().replace(/[^a-z0-9_]/g, '');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Please enter a valid email address.');
    }
    if (cleanUser.length < 3 || cleanUser.length > 20) {
      throw new Error('Username must be 3–20 characters (letters, numbers, underscore).');
    }
    if (params.password.length < 8) {
      throw new Error('Password must be at least 8 characters long.');
    }

    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { data, error } = await sb.auth.signUp({
        email,
        password: params.password,
        options: {
          data: {
            username: cleanUser,
            display_name: username,
          },
        },
      });
      if (error) throw new Error(error.message);
      if (!data.user) throw new Error('Account created — please verify your email to continue.');
      return {
        id: data.user.id,
        email,
        username: cleanUser,
        displayName: username,
        avatarColor: '#8b5cf6',
        role: 'user',
        createdAt: data.user.created_at,
      };
    }

    const users = readUsers();
    if (users.some((u) => u.email === email)) {
      throw new Error('An account with that email already exists.');
    }
    if (users.some((u) => u.username === cleanUser)) {
      throw new Error('That username is already taken.');
    }

    const { hash, salt } = await hashPassword(params.password);
    const newUser: StoredUser = {
      id: crypto.randomUUID(),
      email,
      username: cleanUser,
      displayName: username,
      avatarColor: AVATAR_COLORS[secureRandomInt(AVATAR_COLORS.length)],
      role: 'user',
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    };
    users.push(newUser);
    writeUsers(users);
    localStorage.setItem(SESSION_KEY, newUser.id);
    return toPublicProfile(newUser);
  },

  async signIn(params: {
    identifier: string;
    password: string;
    rememberMe?: boolean;
  }): Promise<UserProfile> {
    const id = params.identifier.trim().toLowerCase();
    if (!id) throw new Error('Please enter your email or username.');
    if (!params.password) throw new Error('Please enter your password.');

    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      let email = id;
      if (!id.includes('@')) {
        const { data: resolved, error: resolveErr } = await sb.rpc('resolve_login_email', {
          p_identifier: id,
        });
        if (resolveErr || !resolved) {
          throw new Error('No account found with that username.');
        }
        email = String(resolved);
      }
      const { data, error } = await sb.auth.signInWithPassword({
        email,
        password: params.password,
      });
      if (error) throw new Error(error.message);
      const profile = await this.getCurrentSession();
      if (!profile) {
        return {
          id: data.user.id,
          email,
          username: email.split('@')[0],
          displayName: email.split('@')[0],
          avatarColor: '#8b5cf6',
          role: 'user',
          createdAt: data.user.created_at,
        };
      }
      return profile;
    }

    const users = readUsers();
    const user = users.find((u) => u.email === id || u.username === id);
    if (!user) {
      throw new Error('No account found with that email or username.');
    }
    const ok = await verifyPassword(params.password, user.passwordHash, user.passwordSalt);
    if (!ok) {
      throw new Error('Incorrect password. Please try again.');
    }
    if (params.rememberMe === false) {
      sessionStorage.setItem(SESSION_KEY, user.id);
      localStorage.removeItem(SESSION_KEY);
    } else {
      localStorage.setItem(SESSION_KEY, user.id);
      sessionStorage.removeItem(SESSION_KEY);
    }
    return toPublicProfile(user);
  },

  async requestPasswordReset(email: string): Promise<string> {
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      throw new Error('Enter a valid email address to reset your password.');
    }

    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.auth.resetPasswordForEmail(clean, {
        redirectTo: `${window.location.origin}/auth`,
      });
      if (error) throw new Error(error.message);
      return 'Password reset link sent! Check your inbox.';
    }

    // Never reveal whether an email exists in production-style message
    return 'If an account matches this email, recovery instructions have been dispatched. (Connect Supabase SMTP to send real reset emails.)';
  },

  async signOut(): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      await sb.auth.signOut();
      return;
    }
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  },

  // ---- ROOMS DIRECTORY ----
  async listRooms(): Promise<RoomSummary[]> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { data: roomsData, error } = await sb
        .from('rooms')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(30);
      if (error) throw new Error(error.message);
      const { data: membersData } = await sb.from('room_members').select('*');
      const members = (membersData ?? []).map((m) => mapMember(m as Record<string, unknown>));

      return (roomsData ?? []).map((r) => {
        const room = mapRoom(r as Record<string, unknown>);
        const rm = members.filter((m) => m.roomId === room.id);
        const host = rm.find((m) => m.userId === room.hostId);
        return {
          ...room,
          playerCount: rm.filter((m) => m.role === 'player').length,
          spectatorCount: rm.filter((m) => m.role === 'spectator').length,
          hostName: host?.displayName ?? 'Host',
        };
      });
    }

    const store = readStore();
    return store.rooms
      .slice()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((room) => {
        const rm = store.members.filter((m) => m.roomId === room.id);
        const host = rm.find((m) => m.userId === room.hostId);
        return {
          ...room,
          playerCount: rm.filter((m) => m.role === 'player').length,
          spectatorCount: rm.filter((m) => m.role === 'spectator').length,
          hostName: host?.displayName ?? 'Host',
        };
      });
  },

  async createRoom(params: {
    user: UserProfile;
    gameSlug: GameSlug;
    displayName: string;
    roomTitle?: string;
    allowSpectators: boolean;
    maxPlayers: number;
  }): Promise<Room> {
    const meta = getGameBySlug(params.gameSlug);
    const clampedMax = Math.max(meta.minPlayers, Math.min(meta.maxPlayers, params.maxPlayers));
    const displayName = (params.displayName.trim() || params.user.displayName).slice(0, 24);

    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { data, error } = await sb.rpc('create_room', {
        p_game_slug: params.gameSlug,
        p_display_name: displayName,
        p_allow_spectators: params.allowSpectators,
        p_max_players: clampedMax,
        p_room_title: params.roomTitle?.trim() || `${meta.name} Lounge`,
      });
      if (error) throw new Error(error.message);
      return mapRoom(data as Record<string, unknown>);
    }

    const store = readStore();
    let code = generateSecureCode(6);
    while (store.rooms.some((r) => r.code === code)) {
      code = generateSecureCode(6);
    }
    const now = new Date().toISOString();
    const room: Room = {
      id: crypto.randomUUID(),
      code,
      title: params.roomTitle?.trim() || `${meta.name} Party`,
      gameSlug: params.gameSlug,
      hostId: params.user.id,
      status: 'waiting',
      allowSpectators: params.allowSpectators,
      maxPlayers: clampedMax,
      createdAt: now,
      updatedAt: now,
    };
    const member: RoomMember = {
      id: crypto.randomUUID(),
      roomId: room.id,
      userId: params.user.id,
      displayName,
      role: 'player',
      seatIndex: 0,
      color: params.gameSlug === 'ludo' ? 'red' : params.user.avatarColor,
      isReady: true,
      isConnected: true,
      lastSeen: now,
      joinedAt: now,
    };
    store.rooms.push(room);
    store.members.push(member);
    pushEvent(store, makeEvent(room.id, 'room_created', `${displayName} created room ${code}.`, displayName));
    writeStore(store, room.id);
    return room;
  },

  async joinRoom(params: {
    user: UserProfile;
    code: string;
    displayName: string;
    asSpectator?: boolean;
  }): Promise<Room> {
    const cleanCode = params.code.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(cleanCode)) {
      throw new Error('Enter a valid room code (letters and numbers only).');
    }
    const displayName = (params.displayName.trim() || params.user.displayName).slice(0, 24);

    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { data, error } = await sb.rpc('join_room', {
        p_room_code: cleanCode,
        p_display_name: displayName,
        p_as_spectator: Boolean(params.asSpectator),
      });
      if (error) throw new Error(error.message);
      return mapRoom(data as Record<string, unknown>);
    }

    const store = readStore();
    const room = store.rooms.find((r) => r.code.toUpperCase() === cleanCode);
    if (!room) {
      throw new Error(`Room "${cleanCode}" was not found. Check the code and try again.`);
    }

    const now = new Date().toISOString();
    const existing = store.members.find((m) => m.roomId === room.id && m.userId === params.user.id);
    if (existing) {
      existing.isConnected = true;
      existing.lastSeen = now;
      existing.displayName = displayName;
      room.updatedAt = now;
      writeStore(store, room.id);
      return room;
    }

    if (params.asSpectator) {
      if (!room.allowSpectators) {
        throw new Error('Spectator mode is disabled by the host for this room.');
      }
      store.members.push({
        id: crypto.randomUUID(),
        roomId: room.id,
        userId: params.user.id,
        displayName,
        role: 'spectator',
        seatIndex: null,
        color: null,
        isReady: false,
        isConnected: true,
        lastSeen: now,
        joinedAt: now,
      });
      pushEvent(store, makeEvent(room.id, 'spectator_joined', `${displayName} joined as spectator.`, displayName));
      room.updatedAt = now;
      writeStore(store, room.id);
      return room;
    }

    if (room.gameSlug !== 'truth-or-dare' && room.status === 'playing') {
      throw new Error('This match is already underway. Try joining as a spectator.');
    }

    const players = store.members.filter((m) => m.roomId === room.id && m.role === 'player');
    if (players.length >= room.maxPlayers) {
      throw new Error(`Room is full (${players.length}/${room.maxPlayers} players).`);
    }

    const takenSeats = new Set(players.map((p) => p.seatIndex));
    let seat = 0;
    while (takenSeats.has(seat)) seat++;
    const ludoColors = ['red', 'green', 'yellow', 'blue'];

    store.members.push({
      id: crypto.randomUUID(),
      roomId: room.id,
      userId: params.user.id,
      displayName,
      role: 'player',
      seatIndex: seat,
      color: room.gameSlug === 'ludo' ? ludoColors[seat % 4] : AVATAR_COLORS[seat % AVATAR_COLORS.length],
      isReady: false,
      isConnected: true,
      lastSeen: now,
      joinedAt: now,
    });
    pushEvent(store, makeEvent(room.id, 'player_joined', `${displayName} joined the party.`, displayName));
    room.updatedAt = now;
    writeStore(store, room.id);
    return room;
  },

  async addPreviewGuestPlayer(roomId: string, customName?: string): Promise<void> {
    if (isSupabaseConfigured) {
      throw new Error('Guest simulation is only available in Local Preview Mode.');
    }
    const store = readStore();
    const room = store.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error('Room not found.');
    const players = store.members.filter((m) => m.roomId === roomId && m.role === 'player');
    if (players.length >= room.maxPlayers) {
      throw new Error(`Maximum ${room.maxPlayers} players reached.`);
    }

    const sampleNames = [
      'RADHE', 'AARAV', 'DIYA', 'KABIR', 'MEERA', 'VIKRAM', 'ANANYA', 'ROHAN',
      'ISHA', 'ARJUN', 'PRIYA', 'DEV', 'SANA', 'KARTIK', 'NAINA',
    ];
    const used = new Set(players.map((p) => p.displayName.toUpperCase()));
    const pickedName =
      customName?.trim().toUpperCase().slice(0, 18) ||
      sampleNames.find((n) => !used.has(n)) ||
      `GUEST ${players.length + 1}`;

    const takenSeats = new Set(players.map((p) => p.seatIndex));
    let seat = 0;
    while (takenSeats.has(seat)) seat++;
    const now = new Date().toISOString();
    const ludoColors = ['red', 'green', 'yellow', 'blue'];

    store.members.push({
      id: crypto.randomUUID(),
      roomId,
      userId: `preview-guest-${crypto.randomUUID()}`,
      displayName: pickedName,
      role: 'player',
      seatIndex: seat,
      color: room.gameSlug === 'ludo' ? ludoColors[seat % 4] : AVATAR_COLORS[seat % AVATAR_COLORS.length],
      isReady: true,
      isConnected: true,
      lastSeen: now,
      joinedAt: now,
    });
    pushEvent(store, makeEvent(roomId, 'player_joined', `${pickedName} joined the party (preview guest).`, pickedName));
    room.updatedAt = now;
    writeStore(store, roomId);
  },

  async getRoomSnapshotByCode(code: string): Promise<RoomSnapshot | null> {
    const clean = code.trim().toUpperCase();
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { data: roomRow } = await sb.from('rooms').select('*').eq('code', clean).maybeSingle();
      if (!roomRow) return null;
      const room = mapRoom(roomRow as Record<string, unknown>);
      const [{ data: memRows }, { data: gsRow }, { data: evRows }] = await Promise.all([
        sb.from('room_members').select('*').eq('room_id', room.id),
        sb.from('game_states').select('*').eq('room_id', room.id).maybeSingle(),
        sb
          .from('game_events')
          .select('*')
          .eq('room_id', room.id)
          .order('created_at', { ascending: false })
          .limit(40),
      ]);

      return {
        room,
        members: (memRows ?? []).map((m) => mapMember(m as Record<string, unknown>)),
        gameState: gsRow
          ? {
              roomId: String(gsRow.room_id),
              gameSlug: gsRow.game_slug as GameSlug,
              state: gsRow.state as AnyGameState,
              version: Number(gsRow.version),
              updatedAt: String(gsRow.updated_at),
            }
          : null,
        events: (evRows ?? []).map((e) => mapEvent(e as Record<string, unknown>)),
      };
    }

    const store = readStore();
    const room = store.rooms.find((r) => r.code.toUpperCase() === clean);
    if (!room) return null;
    return buildSnapshot(store, room.id);
  },

  subscribeRoom(roomId: string, onChange: () => void): () => void {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const channel = sb
        .channel(`room:${roomId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
          onChange
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'room_members', filter: `room_id=eq.${roomId}` },
          onChange
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'game_states', filter: `room_id=eq.${roomId}` },
          onChange
        )
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'game_events', filter: `room_id=eq.${roomId}` },
          onChange
        )
        .subscribe();

      return () => {
        void sb.removeChannel(channel);
      };
    }

    const onLocal: LocalListener = (changedRoomId) => {
      if (!changedRoomId || changedRoomId === roomId) {
        onChange();
      }
    };
    const onMsg = (ev: MessageEvent) => {
      if (ev.data?.type === 'store_updated' && (!ev.data.roomId || ev.data.roomId === roomId)) {
        onChange();
      }
    };
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === STORE_KEY) onChange();
    };
    localListeners.add(onLocal);
    broadcastChannel?.addEventListener('message', onMsg);
    window.addEventListener('storage', onStorage);
    return () => {
      localListeners.delete(onLocal);
      broadcastChannel?.removeEventListener('message', onMsg);
      window.removeEventListener('storage', onStorage);
    };
  },

  subscribeLobby(onChange: () => void): () => void {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const channel = sb
        .channel('lobby:rooms')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms' }, onChange)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'room_members' }, onChange)
        .subscribe();
      return () => {
        void sb.removeChannel(channel);
      };
    }
    const onLocal: LocalListener = () => onChange();
    const onMsg = () => onChange();
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === STORE_KEY) onChange();
    };
    localListeners.add(onLocal);
    broadcastChannel?.addEventListener('message', onMsg);
    window.addEventListener('storage', onStorage);
    return () => {
      localListeners.delete(onLocal);
      broadcastChannel?.removeEventListener('message', onMsg);
      window.removeEventListener('storage', onStorage);
    };
  },

  async leaveRoom(roomId: string, userId: string): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      await sb.rpc('leave_room', { p_room_id: roomId });
      return;
    }

    const store = readStore();
    const room = store.rooms.find((r) => r.id === roomId);
    const member = store.members.find((m) => m.roomId === roomId && m.userId === userId);
    if (!room || !member) return;

    store.members = store.members.filter((m) => m.id !== member.id);
    pushEvent(store, makeEvent(roomId, 'player_left', `${member.displayName} left the room.`, member.displayName));

    if (room.hostId === userId) {
      const nextHost = store.members
        .filter((m) => m.roomId === roomId && m.role === 'player' && !m.userId.startsWith('preview-guest-'))
        .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))[0];
      if (!nextHost) {
        // Delete empty room
        store.rooms = store.rooms.filter((r) => r.id !== roomId);
        store.members = store.members.filter((m) => m.roomId !== roomId);
        store.gameStates = store.gameStates.filter((g) => g.roomId !== roomId);
      } else {
        room.hostId = nextHost.userId;
        pushEvent(
          store,
          makeEvent(roomId, 'host_changed', `${nextHost.displayName} is now the room host.`, nextHost.displayName)
        );
      }
    }
    writeStore(store, roomId);
  },

  async toggleReady(roomId: string, userId: string, isReady: boolean): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('set_ready_status', {
        p_room_id: roomId,
        p_is_ready: isReady,
      });
      if (error) throw new Error(error.message);
      return;
    }

    const store = readStore();
    const member = store.members.find((m) => m.roomId === roomId && m.userId === userId);
    if (!member || member.role !== 'player') return;
    member.isReady = isReady;
    member.isConnected = true;
    member.lastSeen = new Date().toISOString();
    writeStore(store, roomId);
  },

  async sendHeartbeat(roomId: string, userId: string): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      await sb.rpc('update_heartbeat', { p_room_id: roomId });
      return;
    }
    const store = readStore();
    const member = store.members.find((m) => m.roomId === roomId && m.userId === userId);
    if (member) {
      let statusChanged = !member.isConnected;
      member.lastSeen = new Date().toISOString();
      member.isConnected = true;
      // Keep preview guest players connected automatically
      const cutoff = Date.now() - 30_000;
      store.members
        .filter((m) => m.roomId === roomId && !m.userId.startsWith('preview-guest-'))
        .forEach((m) => {
          if (new Date(m.lastSeen).getTime() < cutoff && m.isConnected) {
            m.isConnected = false;
            statusChanged = true;
          }
        });
      if (statusChanged) {
        writeStore(store, roomId);
      } else {
        localStorage.setItem(STORE_KEY, JSON.stringify(store));
      }
    }
  },

  async updateRoomSettings(params: {
    roomId: string;
    userId: string;
    title: string;
    allowSpectators: boolean;
    maxPlayers: number;
  }): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('update_room_settings', {
        p_room_id: params.roomId,
        p_allow_spectators: params.allowSpectators,
        p_room_title: params.title,
        p_max_players: params.maxPlayers,
      });
      if (error) throw new Error(error.message);
      return;
    }

    const store = readStore();
    const room = store.rooms.find((r) => r.id === params.roomId);
    if (!room || room.hostId !== params.userId) {
      throw new Error('Only the host can modify room settings.');
    }
    const meta = getGameBySlug(room.gameSlug);
    room.title = params.title.trim() || room.title;
    room.allowSpectators = params.allowSpectators;
    room.maxPlayers = Math.max(meta.minPlayers, Math.min(meta.maxPlayers, params.maxPlayers));
    room.updatedAt = new Date().toISOString();
    pushEvent(store, makeEvent(room.id, 'settings_updated', 'Host updated room settings.'));
    writeStore(store, room.id);
  },

  async kickMember(roomId: string, hostId: string, targetUserId: string): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('kick_member', {
        p_room_id: roomId,
        p_target_user_id: targetUserId,
      });
      if (error) throw new Error(error.message);
      return;
    }

    const store = readStore();
    const room = store.rooms.find((r) => r.id === roomId);
    if (!room || room.hostId !== hostId) throw new Error('Only the host can remove members.');
    const target = store.members.find((m) => m.roomId === roomId && m.userId === targetUserId);
    if (!target) return;
    store.members = store.members.filter((m) => m.id !== target.id);
    pushEvent(store, makeEvent(roomId, 'member_kicked', `${target.displayName} was removed by the host.`));
    writeStore(store, roomId);
  },

  // ---- START MATCH ----
  async startGame(roomId: string, userId: string): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('start_game', { p_room_id: roomId });
      if (error) throw new Error(error.message);
      return;
    }

    const store = readStore();
    const room = store.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error('Room not found.');
    if (room.hostId !== userId) throw new Error('Only the host can start the game.');

    const players = store.members
      .filter((m) => m.roomId === roomId && m.role === 'player' && m.isConnected)
      .sort((a, b) => (a.seatIndex ?? 99) - (b.seatIndex ?? 99));

    if (players.length < 2) {
      throw new Error('At least 2 connected players are required to start.');
    }

    room.status = 'playing';
    room.updatedAt = new Date().toISOString();

    if (room.gameSlug === 'tictactoe') {
      const initial = createInitialTicTacToeState(players);
      upsertGameState(store, roomId, 'tictactoe', initial);
      pushEvent(store, makeEvent(roomId, 'game_started', `Tic Tac Toe started! ${initial.playerXName} (X) goes first.`));
    } else if (room.gameSlug === 'ludo') {
      const initial = createInitialLudoState(players);
      upsertGameState(store, roomId, 'ludo', initial);
      pushEvent(store, makeEvent(roomId, 'game_started', `Ludo started with ${initial.players.length} players!`));
    } else {
      const initial: TruthOrDareState = {
        phase: 'idle',
        roundNumber: 0,
        spinStartedAt: null,
        spinEndsAt: null,
        spinDurationMs: 10_000,
        selectedUserId: null,
        selectedDisplayName: null,
        choice: null,
        prompt: null,
        bannerMessage: null,
        usedPromptIds: [],
        history: [],
        eligiblePlayerIds: players.map((p) => p.userId),
      };
      upsertGameState(store, roomId, 'truth-or-dare', initial);
      pushEvent(store, makeEvent(roomId, 'game_started', 'Truth or Dare lounge opened! Host can spin the roulette.'));
    }

    writeStore(store, roomId);
  },

  // ---- TIC TAC TOE ----
  async tttMove(roomId: string, userId: string, cellIndex: number): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('ttt_make_move', {
        p_room_id: roomId,
        p_cell_index: cellIndex,
      });
      if (error) throw new Error(error.message);
      return;
    }

    const store = readStore();
    const gs = store.gameStates.find((g) => g.roomId === roomId);
    if (!gs || gs.gameSlug !== 'tictactoe') throw new Error('Tic Tac Toe match not found.');
    const member = store.members.find((m) => m.roomId === roomId && m.userId === userId);
    if (!member || member.role !== 'player') throw new Error('Spectators cannot make moves.');

    const { next, message } = applyTTTMove(gs.state as TicTacToeState, userId, cellIndex);
    upsertGameState(store, roomId, 'tictactoe', next);
    pushEvent(store, makeEvent(roomId, 'ttt_move', message, member.displayName));
    writeStore(store, roomId);
  },

  async tttRematch(roomId: string, userId: string): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('ttt_rematch', { p_room_id: roomId });
      if (error) throw new Error(error.message);
      return;
    }

    const store = readStore();
    const gs = store.gameStates.find((g) => g.roomId === roomId);
    if (!gs || gs.gameSlug !== 'tictactoe') return;
    const member = store.members.find((m) => m.roomId === roomId && m.userId === userId);
    if (!member || member.role !== 'player') throw new Error('Spectators cannot restart the match.');

    const next = rematchTicTacToe(gs.state as TicTacToeState);
    upsertGameState(store, roomId, 'tictactoe', next);
    pushEvent(
      store,
      makeEvent(roomId, 'ttt_rematch', `Round ${next.roundNumber} started! ${next.playerXName} plays X.`, member.displayName)
    );
    writeStore(store, roomId);
  },

  // ---- LUDO ----
  async ludoRoll(roomId: string, userId: string): Promise<number> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { data, error } = await sb.rpc('ludo_roll_dice', { p_room_id: roomId });
      if (error) throw new Error(error.message);
      return Number(data?.diceValue ?? 1);
    }

    const store = readStore();
    const gs = store.gameStates.find((g) => g.roomId === roomId);
    if (!gs || gs.gameSlug !== 'ludo') throw new Error('Ludo game not found.');
    const member = store.members.find((m) => m.roomId === roomId && m.userId === userId);
    if (!member || member.role !== 'player') throw new Error('Spectators cannot roll the dice.');

    const { next, message, rolled } = rollLudoDice(gs.state as LudoState, userId);
    upsertGameState(store, roomId, 'ludo', next);
    pushEvent(store, makeEvent(roomId, 'ludo_roll', message, member.displayName));
    writeStore(store, roomId);
    return rolled;
  },

  async ludoMove(roomId: string, userId: string, tokenIndex: number): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('ludo_move_token', {
        p_room_id: roomId,
        p_token_index: tokenIndex,
      });
      if (error) throw new Error(error.message);
      return;
    }

    const store = readStore();
    const gs = store.gameStates.find((g) => g.roomId === roomId);
    if (!gs || gs.gameSlug !== 'ludo') throw new Error('Ludo game not found.');
    const member = store.members.find((m) => m.roomId === roomId && m.userId === userId);
    if (!member || member.role !== 'player') throw new Error('Spectators cannot move tokens.');

    const { next, message } = moveLudoToken(gs.state as LudoState, userId, tokenIndex);
    upsertGameState(store, roomId, 'ludo', next);
    pushEvent(store, makeEvent(roomId, 'ludo_move', message, member.displayName));
    writeStore(store, roomId);
  },

  async ludoRestart(roomId: string, userId: string): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('ludo_restart', { p_room_id: roomId });
      if (error) throw new Error(error.message);
      return;
    }

    const store = readStore();
    const room = store.rooms.find((r) => r.id === roomId);
    if (!room) return;
    if (room.hostId !== userId) throw new Error('Only the host can reset the Ludo board.');
    const gs = store.gameStates.find((g) => g.roomId === roomId);
    const prevRound = (gs?.state as LudoState | undefined)?.roundNumber ?? 1;
    const players = store.members
      .filter((m) => m.roomId === roomId && m.role === 'player')
      .sort((a, b) => (a.seatIndex ?? 99) - (b.seatIndex ?? 99));
    const next = createInitialLudoState(players, prevRound + 1);
    upsertGameState(store, roomId, 'ludo', next);
    pushEvent(store, makeEvent(roomId, 'ludo_restart', `Ludo Round ${next.roundNumber} began!`));
    writeStore(store, roomId);
  },

  // ---- TRUTH OR DARE (Authoritative 10s Roulette) ----
  async todStartRound(roomId: string, userId: string): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('tod_start_round', { p_room_id: roomId });
      if (error) throw new Error(error.message);
      return;
    }

    const store = readStore();
    const room = store.rooms.find((r) => r.id === roomId);
    if (!room || room.hostId !== userId) {
      throw new Error('Only the host can start the Truth or Dare roulette.');
    }

    const eligible = store.members
      .filter((m) => m.roomId === roomId && m.role === 'player' && m.isConnected)
      .sort((a, b) => (a.seatIndex ?? 99) - (b.seatIndex ?? 99));

    if (eligible.length < 2) {
      throw new Error('At least 2 connected players are required to start a round.');
    }

    // Authoritative CSPRNG selection happens ONCE and is broadcast identically to all clients
    const winner = eligible[secureRandomInt(eligible.length)];
    const prev = store.gameStates.find((g) => g.roomId === roomId)?.state as
      | TruthOrDareState
      | undefined;

    const nowMs = Date.now();
    const durationMs = 10_000;
    const next: TruthOrDareState = {
      phase: 'spinning',
      roundNumber: (prev?.roundNumber ?? 0) + 1,
      spinStartedAt: new Date(nowMs).toISOString(),
      spinEndsAt: new Date(nowMs + durationMs).toISOString(),
      spinDurationMs: durationMs,
      selectedUserId: winner.userId,
      selectedDisplayName: winner.displayName,
      choice: null,
      prompt: null,
      bannerMessage: null,
      usedPromptIds: prev?.usedPromptIds ?? [],
      history: prev?.history ?? [],
      eligiblePlayerIds: eligible.map((p) => p.userId),
    };

    room.status = 'playing';
    room.updatedAt = new Date(nowMs).toISOString();
    upsertGameState(store, roomId, 'truth-or-dare', next);
    pushEvent(
      store,
      makeEvent(roomId, 'tod_spin_started', `Round ${next.roundNumber} roulette spinning for 10 seconds...`, 'Host')
    );
    writeStore(store, roomId);
  },

  async todRevealWinner(roomId: string): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      await sb.rpc('tod_reveal_winner', { p_room_id: roomId });
      return;
    }

    const store = readStore();
    const gs = store.gameStates.find((g) => g.roomId === roomId);
    if (!gs || gs.gameSlug !== 'truth-or-dare') return;
    const state = gs.state as TruthOrDareState;
    if (state.phase !== 'spinning' || !state.spinEndsAt) return;
    if (Date.now() < new Date(state.spinEndsAt).getTime() - 250) return;

    const next: TruthOrDareState = {
      ...state,
      phase: 'choosing',
    };
    upsertGameState(store, roomId, 'truth-or-dare', next);
    pushEvent(
      store,
      makeEvent(
        roomId,
        'tod_player_selected',
        `${(state.selectedDisplayName ?? 'PLAYER').toUpperCase()} was selected! Choose Truth or Dare.`,
        state.selectedDisplayName
      )
    );
    writeStore(store, roomId);
  },

  async todSelectChoice(roomId: string, actorUserId: string, choice: TodChoice, hostOverrideForGuest = false): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('tod_submit_choice', {
        p_room_id: roomId,
        p_choice: choice,
      });
      if (error) throw new Error(error.message);
      return;
    }

    const store = readStore();
    const room = store.rooms.find((r) => r.id === roomId);
    const gs = store.gameStates.find((g) => g.roomId === roomId);
    if (!room || !gs || gs.gameSlug !== 'truth-or-dare') return;
    const state = gs.state as TruthOrDareState;

    const isSelectedGuest = Boolean(state.selectedUserId?.startsWith('preview-guest-'));
    const allowed =
      actorUserId === state.selectedUserId ||
      (hostOverrideForGuest && isSelectedGuest && actorUserId === room.hostId);

    if (!allowed) {
      throw new Error(`Only ${state.selectedDisplayName} can choose Truth or Dare.`);
    }

    const promptItem = pickTodPrompt(choice, state.usedPromptIds);
    const banner = `${(state.selectedDisplayName ?? 'PLAYER').toUpperCase()} SELECTED ${choice}`;

    const next: TruthOrDareState = {
      ...state,
      phase: 'revealed',
      choice,
      prompt: promptItem.prompt,
      bannerMessage: banner,
      usedPromptIds: [...state.usedPromptIds.slice(-40), promptItem.id],
      history: [
        {
          round: state.roundNumber,
          playerName: state.selectedDisplayName ?? 'Player',
          choice,
          prompt: promptItem.prompt,
        },
        ...state.history.slice(0, 24),
      ],
    };
    upsertGameState(store, roomId, 'truth-or-dare', next);
    pushEvent(store, makeEvent(roomId, 'tod_choice_revealed', banner, state.selectedDisplayName));
    writeStore(store, roomId);
  },

  async todSkipPrompt(roomId: string, actorUserId: string): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('tod_skip_prompt', { p_room_id: roomId });
      if (error) throw new Error(error.message);
      return;
    }

    const store = readStore();
    const room = store.rooms.find((r) => r.id === roomId);
    const gs = store.gameStates.find((g) => g.roomId === roomId);
    if (!room || !gs || gs.gameSlug !== 'truth-or-dare') return;
    const state = gs.state as TruthOrDareState;
    if (!state.choice) return;

    if (actorUserId !== room.hostId && actorUserId !== state.selectedUserId) {
      throw new Error('Only the host or selected player can skip this challenge.');
    }

    const fresh = pickTodPrompt(state.choice, state.usedPromptIds);
    const next: TruthOrDareState = {
      ...state,
      prompt: fresh.prompt,
      usedPromptIds: [...state.usedPromptIds.slice(-40), fresh.id],
    };
    upsertGameState(store, roomId, 'truth-or-dare', next);
    pushEvent(
      store,
      makeEvent(
        roomId,
        'tod_prompt_skipped',
        `${state.selectedDisplayName} skipped for a fresh ${state.choice}.`,
        state.selectedDisplayName
      )
    );
    writeStore(store, roomId);
  },

  // ---- ADMIN PANEL API ----
  async adminGetOverview(): Promise<AdminOverview> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { data, error } = await sb.rpc('admin_get_overview');
      if (error) throw new Error(error.message);
      return data as AdminOverview;
    }

    const users = readUsers();
    const store = readStore();
    const prompts = readLocalPrompts();
    const gamesMap = readGamesActiveMap();

    return {
      totalUsers: users.length,
      totalAdmins: users.filter((u) => u.role === 'admin').length,
      totalRooms: store.rooms.length,
      activePlayingRooms: store.rooms.filter((r) => r.status === 'playing').length,
      waitingRooms: store.rooms.filter((r) => r.status === 'waiting').length,
      livePlayers: store.members.filter((m) => m.role === 'player' && m.isConnected).length,
      liveSpectators: store.members.filter((m) => m.role === 'spectator' && m.isConnected).length,
      totalPrompts: prompts.filter((p) => p.isActive).length,
      truthPrompts: prompts.filter((p) => p.kind === 'TRUTH' && p.isActive).length,
      darePrompts: prompts.filter((p) => p.kind === 'DARE' && p.isActive).length,
      totalEvents: store.events.length,
      activeGames: Object.values(gamesMap).filter(Boolean).length,
    };
  },

  async adminListUsers(): Promise<UserProfile[]> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { data, error } = await sb.rpc('admin_list_users');
      if (error) throw new Error(error.message);
      return (data ?? []) as UserProfile[];
    }

    return readUsers()
      .map(toPublicProfile)
      .sort((a, b) => {
        if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  },

  async adminSetUserRole(currentAdminId: string, targetUserId: string, role: UserRole): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('admin_set_user_role', {
        p_target_user_id: targetUserId,
        p_role: role,
      });
      if (error) throw new Error(error.message);
      return;
    }

    if (targetUserId === currentAdminId && role !== 'admin') {
      throw new Error('You cannot remove your own admin role.');
    }
    const users = readUsers();
    const target = users.find((u) => u.id === targetUserId);
    if (!target) throw new Error('User not found.');
    target.role = role;
    writeUsers(users);
    emitLocalUpdate();
  },

  async adminListRooms(): Promise<AdminRoomRecord[]> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { data, error } = await sb.rpc('admin_list_rooms');
      if (error) throw new Error(error.message);
      return (data ?? []) as AdminRoomRecord[];
    }

    const store = readStore();
    return store.rooms
      .slice()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((room) => {
        const rm = store.members.filter((m) => m.roomId === room.id);
        const host = rm.find((m) => m.userId === room.hostId);
        return {
          ...room,
          playerCount: rm.filter((m) => m.role === 'player').length,
          spectatorCount: rm.filter((m) => m.role === 'spectator').length,
          hostName: host?.displayName ?? 'Host',
          members: rm.map((m) => ({
            id: m.id,
            userId: m.userId,
            displayName: m.displayName,
            role: m.role,
            isConnected: m.isConnected,
            isReady: m.isReady,
          })),
        };
      });
  },

  async adminCloseRoom(roomId: string): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('admin_close_room', { p_room_id: roomId });
      if (error) throw new Error(error.message);
      return;
    }

    const store = readStore();
    store.rooms = store.rooms.filter((r) => r.id !== roomId);
    store.members = store.members.filter((m) => m.roomId !== roomId);
    store.gameStates = store.gameStates.filter((g) => g.roomId !== roomId);
    store.events = store.events.filter((e) => e.roomId !== roomId);
    writeStore(store, roomId);
  },

  async adminUpdateRoomStatus(roomId: string, status: RoomStatus): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('admin_update_room_status', {
        p_room_id: roomId,
        p_status: status,
      });
      if (error) throw new Error(error.message);
      return;
    }

    const store = readStore();
    const room = store.rooms.find((r) => r.id === roomId);
    if (!room) throw new Error('Room not found.');
    room.status = status;
    room.updatedAt = new Date().toISOString();
    pushEvent(store, makeEvent(roomId, 'admin_action', `Admin changed room status to ${status}.`, 'Admin'));
    writeStore(store, roomId);
  },

  async adminKickMember(roomId: string, targetUserId: string): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('admin_kick_member', {
        p_room_id: roomId,
        p_target_user_id: targetUserId,
      });
      if (error) throw new Error(error.message);
      return;
    }

    const store = readStore();
    const target = store.members.find((m) => m.roomId === roomId && m.userId === targetUserId);
    if (!target) return;
    store.members = store.members.filter((m) => m.id !== target.id);
    pushEvent(store, makeEvent(roomId, 'admin_kick', `${target.displayName} was removed by an admin.`, 'Admin'));
    writeStore(store, roomId);
  },

  async adminListGames(): Promise<AdminGameRecord[]> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { data, error } = await sb.rpc('admin_list_games');
      if (error) throw new Error(error.message);
      return (data ?? []) as AdminGameRecord[];
    }

    const activeMap = readGamesActiveMap();
    return GAMES_CATALOG.map((g) => ({
      slug: g.slug,
      name: g.name,
      description: g.description,
      minPlayers: g.minPlayers,
      maxPlayers: g.maxPlayers,
      supportsSpectators: true,
      isActive: activeMap[g.slug] ?? true,
    }));
  },

  async adminToggleGame(slug: GameSlug, isActive: boolean): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('admin_toggle_game', {
        p_game_slug: slug,
        p_is_active: isActive,
      });
      if (error) throw new Error(error.message);
      return;
    }

    const map = readGamesActiveMap();
    map[slug] = isActive;
    writeGamesActiveMap(map);
  },

  async adminListPrompts(): Promise<AdminPromptRecord[]> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { data, error } = await sb.rpc('admin_list_prompts');
      if (error) throw new Error(error.message);
      return (data ?? []) as AdminPromptRecord[];
    }
    return readLocalPrompts();
  },

  async adminAddPrompt(
    kind: 'TRUTH' | 'DARE',
    prompt: string,
    intensity: 'friendly' | 'fun' | 'creative' = 'friendly'
  ): Promise<AdminPromptRecord> {
    const clean = prompt.trim();
    if (clean.length < 5) throw new Error('Prompt must be at least 5 characters.');

    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { data, error } = await sb.rpc('admin_add_prompt', {
        p_kind: kind,
        p_prompt: clean,
        p_intensity: intensity,
      });
      if (error) throw new Error(error.message);
      return data as AdminPromptRecord;
    }

    const list = readLocalPrompts();
    const created: AdminPromptRecord = {
      id: `custom-${crypto.randomUUID()}`,
      kind,
      prompt: clean,
      intensity,
      isActive: true,
    };
    list.unshift(created);
    writeLocalPrompts(list);
    return created;
  },

  async adminDeletePrompt(promptId: string): Promise<void> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { error } = await sb.rpc('admin_delete_prompt', { p_prompt_id: promptId });
      if (error) throw new Error(error.message);
      return;
    }

    const list = readLocalPrompts().filter((p) => p.id !== promptId);
    writeLocalPrompts(list);
  },

  async adminListEvents(limit = 50): Promise<AdminEventRecord[]> {
    if (isSupabaseConfigured) {
      const sb = getSupabaseClient()!;
      const { data, error } = await sb.rpc('admin_list_events', { p_limit: limit });
      if (error) throw new Error(error.message);
      return (data ?? []) as AdminEventRecord[];
    }

    const store = readStore();
    const roomCodeMap = new Map(store.rooms.map((r) => [r.id, r.code]));
    return store.events
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
      .map((e) => ({
        ...e,
        roomCode: roomCodeMap.get(e.roomId) ?? null,
      }));
  },
};
