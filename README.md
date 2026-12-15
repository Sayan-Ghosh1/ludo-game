# LudoCrown — Real-Time Online Multiplayer Ludo

A complete, production-ready online multiplayer Ludo platform built with **React, TypeScript, Vite, Tailwind CSS, Framer Motion (`motion/react`), and Supabase** (PostgreSQL, Row Level Security, Anonymous Auth, Realtime Postgres Changes, Presence, and Broadcast).

Designed for free deployment on **Vercel** + **Supabase Free Tier** with zero always-on backend servers required.

---

## Completed Features

- **Real-Time Online Multiplayer**: Authoritative game state synchronized instantaneously via Supabase Realtime (`postgres_changes` + `presence` + `broadcast`).
- **Private Rooms & Invite Links**: Generate unique 6-character room codes, share direct `?room=CODE` links, switch colors in the live waiting lobby (duplicate colors prevented), and start matches as host once 2–4 players join.
- **Public Matchmaking**: Automatically match into open waiting public tables or browse active public lobbies.
- **Local Pass & Play**: Full 2, 3, or 4 player offline multiplayer on a single device.
- **Traditional 15×15 SVG Ludo Board**: Dynamic React/SVG board with animated tokens, multi-token square stacking, hover destination previews, valid move highlights, safe squares (4 start + 4 star), home columns, and capture ripple animations.
- **Server-Side Fair Play & Security**: Cryptographically fair server-side dice generation (`pgcrypto`), row-level locking (`SELECT ... FOR UPDATE`), strict turn ownership validation, and Row Level Security on every table.
- **Resilient Sessions & Reconnection**: Refreshing the browser automatically restores your active lobby or live game; live connection status indicator reconciles authoritative state on reconnect.
- **Web Audio Sound Effects & Stats**: Synthesized audio for dice rolls, moves, captures, home column entry, token finishes, and victory (with mute toggle), plus career stats and match history.

---

## 1. Local Installation

```bash
npm install
cp .env.example .env
```

Update `.env` with your Supabase project credentials (never put `service_role` keys in `VITE_*` variables):

```env
VITE_SUPABASE_URL=https://ecicknslrwjspxxaclzu.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_62cc94c8Xbt8L1adRvqmxA_99-lS_qi
```

Run locally:

```bash
npm run dev
```

---

## 2. Supabase Project Setup (One-Time)

1. Open your project in the **Supabase Dashboard**.
2. Go to **Authentication → Providers** and enable **Anonymous Sign-Ins** so guests can play without email registration.
3. Go to **SQL Editor → New Query**, paste the full contents of `supabase/migrations/001_initial_schema.sql`, and click **Run**.
   - Creates tables: `profiles`, `game_rooms`, `room_players`, `game_states`, `game_moves`.
   - Applies indexes and strict Row Level Security policies.
   - Installs all server-authoritative RPC functions (`create_room`, `join_room_by_code`, `find_or_create_public_room`, `select_player_color`, `start_game`, `roll_dice`, `move_token`, `leave_room`, `request_rematch`, `get_player_history`).
   - Adds tables to the `supabase_realtime` publication.

---

## 3. Deploying to GitHub & Vercel (Free Tier)

1. Push this repository to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial LudoCrown multiplayer release"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. Sign in to [Vercel](https://vercel.com) and click **Add New → Project**.
3. Import your GitHub repository (Vercel auto-detects **Vite**; build command `npm run build`, output directory `dist`).
4. Under **Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Click **Deploy**. `vercel.json` is pre-configured for SPA routing.
