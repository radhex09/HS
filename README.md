# HS CREATION — Multiplayer Gaming Platform

A responsive, studio-crafted multiplayer gaming web application built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **GSAP + ScrollTrigger**, **Framer Motion**, and **Supabase** (PostgreSQL, Authentication, Row Level Security, and Realtime).

## Key Features

- **Authentication First** — Animated Login, Signup, and Forgot Password screen with interactive pointer-reactive spotlight and magnetic dot distortion background, show/hide password, password strength feedback, validation, sessions, and logout.
- **Cinematic Homepage** — Full-screen hero with parallax depth, scroll progress bar, text reveals, image mask reveal, animated counters, horizontal pinned showcase, 4-step walkthrough, technology grid, FAQ accordion, and footer.
- **Game Lobby & Spectator Rooms** — Create Party, Join Party, and read-only Spectator Room modes with unique 6-character room codes, ready indicators, host settings, disconnect detection, and live event feed.
- **Truth or Dare (2–15 Players)** — Synchronized **10-second roulette shuffle** driven by authoritative timestamps and server-side random player selection. Selected player chooses **TRUTH** or **DARE** and broadcasts immediately (e.g., `RADHE SELECTED DARE`), followed by an age-appropriate prompt, Skip button, and Next Round host controls.
- **Ludo (2–4 Players)** — Complete responsive 15x15 board, four jewel colors, animated dice roll, safe star cells, captures, home columns, extra turns, three-6s rule, and win detection.
- **Tic Tac Toe (2 Players)** — Glassmorphic 3x3 board with real-time turn indicators, winning line highlight, cumulative scores, restart, and rematch.

## Running Locally

```bash
npm install
npm run dev
```

When Supabase environment variables are not configured, HS CREATION runs in **Local Preview Mode**:
- Passwords are still hashed using salted **PBKDF2-SHA256** via the Web Crypto API (never plain text).
- Rooms, games, and Truth or Dare spins sync across multiple open browser tabs via `BroadcastChannel` + `localStorage`.
- Hosts also get an optional **Add Guest** helper inside waiting rooms to test 2–15 player rounds from a single browser tab.

## Connecting Supabase (Cloud Production Mode)

1. Create a new project at https://supabase.com.
2. Open the **SQL Editor** in your Supabase dashboard and run [`supabase/schema.sql`](./supabase/schema.sql).
   - Creates `profiles`, `games`, `rooms`, `room_members`, `game_states`, `game_events`, and `tod_prompts`.
   - Configures strict **Row Level Security (RLS)** policies and **Realtime** publication.
   - Installs server-authoritative `SECURITY DEFINER` RPCs (including CSPRNG Truth or Dare selection).
3. Copy `.env.example` to `.env` and fill in your **public** project keys:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

> **Security Note:** Never place `SUPABASE_SERVICE_ROLE_KEY` in `.env` or any `VITE_*` variable.

4. Restart `npm run dev` (or rebuild with `npm run build`). The app automatically detects Supabase and switches from **Local Preview Mode** to **Supabase Cloud Sync**.

All server-authoritative RPCs (`create_room`, `join_room`, `leave_room`, `set_ready_status`, `update_heartbeat`, `update_room_settings`, `kick_member`, `start_game`, `tod_start_round`, `tod_reveal_winner`, `tod_submit_choice`, `tod_skip_prompt`, `ttt_make_move`, `ttt_rematch`, `ludo_roll_dice`, `ludo_move_token`, `ludo_restart`) are included in [`supabase/schema.sql`](./supabase/schema.sql).

## Production Build

```bash
npm run build
```
