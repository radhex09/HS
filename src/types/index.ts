export type GameSlug = 'tictactoe' | 'ludo' | 'truth-or-dare';

export type RoomStatus = 'waiting' | 'playing' | 'finished';

export type MemberRole = 'player' | 'spectator';

export type LudoColor = 'red' | 'green' | 'yellow' | 'blue';

export type UserRole = 'user' | 'admin';

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarColor: string;
  role: UserRole;
  createdAt: string;
}

export interface Room {
  id: string;
  code: string;
  title: string;
  gameSlug: GameSlug;
  hostId: string;
  status: RoomStatus;
  allowSpectators: boolean;
  maxPlayers: number;
  createdAt: string;
  updatedAt: string;
}

export interface RoomMember {
  id: string;
  roomId: string;
  userId: string;
  displayName: string;
  role: MemberRole;
  seatIndex: number | null;
  color: string | null;
  isReady: boolean;
  isConnected: boolean;
  lastSeen: string;
  joinedAt: string;
}

export interface RoomSummary extends Room {
  playerCount: number;
  spectatorCount: number;
  hostName: string;
}

export interface GameEvent {
  id: string;
  roomId: string;
  actorName: string | null;
  eventType: string;
  message: string;
  createdAt: string;
}

// --- Tic Tac Toe ---
export type TTTMark = 'X' | 'O' | null;

export interface TicTacToeState {
  board: TTTMark[];
  currentTurn: 'X' | 'O';
  playerXId: string;
  playerXName: string;
  playerOId: string;
  playerOName: string;
  winner: 'X' | 'O' | 'draw' | null;
  winningLine: number[] | null;
  scores: { X: number; O: number; draws: number };
  roundNumber: number;
}

// --- Ludo ---
// Token progress: -1 = home yard, 0..50 = outer loop steps from color start,
// 51..56 = home column steps (56 = finished home triangle!)
export interface LudoPlayerState {
  userId: string;
  displayName: string;
  color: LudoColor;
  tokens: number[]; // length 4
  finished: boolean;
}

export interface LudoState {
  players: LudoPlayerState[];
  currentTurnIndex: number;
  diceValue: number | null;
  diceRollId: number;
  phase: 'roll' | 'move' | 'finished';
  consecutiveSixes: number;
  movableTokenIndices: number[];
  winners: LudoColor[];
  lastAction: string;
  roundNumber: number;
}

// --- Truth or Dare ---
export type TodPhase = 'idle' | 'spinning' | 'choosing' | 'revealed';
export type TodChoice = 'TRUTH' | 'DARE';

export interface TodHistoryEntry {
  round: number;
  playerName: string;
  choice: TodChoice;
  prompt: string;
  skipped?: boolean;
}

export interface TruthOrDareState {
  phase: TodPhase;
  roundNumber: number;
  spinStartedAt: string | null;
  spinEndsAt: string | null;
  spinDurationMs: number;
  selectedUserId: string | null;
  selectedDisplayName: string | null;
  choice: TodChoice | null;
  prompt: string | null;
  bannerMessage: string | null;
  usedPromptIds: string[];
  history: TodHistoryEntry[];
  eligiblePlayerIds: string[];
}

export type AnyGameState = TicTacToeState | LudoState | TruthOrDareState;

export interface GameStateRecord<T = AnyGameState> {
  roomId: string;
  gameSlug: GameSlug;
  state: T;
  version: number;
  updatedAt: string;
}

export interface RoomSnapshot {
  room: Room;
  members: RoomMember[];
  gameState: GameStateRecord | null;
  events: GameEvent[];
}

export interface GameCatalogItem {
  slug: GameSlug;
  name: string;
  tagline: string;
  description: string;
  minPlayers: number;
  maxPlayers: number;
  image: string;
  accentFrom: string;
  accentTo: string;
  features: string[];
}

// --- Admin Panel ---
export interface AdminOverview {
  totalUsers: number;
  totalAdmins: number;
  totalRooms: number;
  activePlayingRooms: number;
  waitingRooms: number;
  livePlayers: number;
  liveSpectators: number;
  totalPrompts: number;
  truthPrompts: number;
  darePrompts: number;
  totalEvents: number;
  activeGames: number;
}

export interface AdminRoomMemberLite {
  id: string;
  userId: string;
  displayName: string;
  role: MemberRole;
  isConnected: boolean;
  isReady: boolean;
}

export interface AdminRoomRecord extends RoomSummary {
  members: AdminRoomMemberLite[];
}

export interface AdminGameRecord {
  slug: GameSlug;
  name: string;
  description: string;
  minPlayers: number;
  maxPlayers: number;
  supportsSpectators: boolean;
  isActive: boolean;
}

export interface AdminPromptRecord {
  id: string;
  kind: 'TRUTH' | 'DARE';
  prompt: string;
  intensity: 'friendly' | 'fun' | 'creative';
  isActive: boolean;
}

export interface AdminEventRecord extends GameEvent {
  roomCode: string | null;
}
