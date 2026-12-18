-- Poker Table Analyzer & Reg Profile Database
-- Run this in Supabase Dashboard → SQL Editor

create table if not exists public.poker_players (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  venue text not null default '',
  stakes_seen text not null default '2/5/10',
  display_name text not null,
  appearance_tags text[] not null default '{}',
  archetype_tag text not null default '待观察',
  color_code text not null default 'gray' check (color_code in ('red', 'blue', 'green', 'gray')),
  leak_summary text not null default '',
  exploit_summary text not null default '',
  drift_warning boolean not null default false,
  sample_count int not null default 0,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists poker_players_user_id_idx on public.poker_players (user_id);
create index if not exists poker_players_venue_idx on public.poker_players (user_id, venue);

create table if not exists public.poker_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  venue text not null default '',
  stakes text not null default '2/5/10',
  buy_in numeric(10, 2),
  cash_out numeric(10, 2),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);

create index if not exists poker_sessions_user_id_idx on public.poker_sessions (user_id);

create table if not exists public.poker_session_seats (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.poker_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  seat_no int not null check (seat_no between 1 and 10),
  player_id uuid references public.poker_players (id) on delete set null,
  is_temp_reg boolean not null default true,
  unique (session_id, seat_no)
);

create index if not exists poker_session_seats_session_idx on public.poker_session_seats (session_id);

create table if not exists public.poker_hand_observations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  player_id uuid not null references public.poker_players (id) on delete cascade,
  session_id uuid references public.poker_sessions (id) on delete set null,
  street text not null check (street in ('preflop', 'flop', 'turn', 'river')),
  position text not null default '',
  action_tags text[] not null default '{}',
  sizing_bucket text not null default '',
  showdown_cards text,
  outcome_tag text not null default '',
  raw_note text,
  created_at timestamptz not null default now()
);

create index if not exists poker_obs_player_idx on public.poker_hand_observations (player_id, created_at desc);

alter table public.poker_players enable row level security;
alter table public.poker_sessions enable row level security;
alter table public.poker_session_seats enable row level security;
alter table public.poker_hand_observations enable row level security;

drop policy if exists "poker_players_owner" on public.poker_players;
drop policy if exists "poker_sessions_owner" on public.poker_sessions;
drop policy if exists "poker_seats_owner" on public.poker_session_seats;
drop policy if exists "poker_obs_owner" on public.poker_hand_observations;

create policy "poker_players_owner"
  on public.poker_players for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "poker_sessions_owner"
  on public.poker_sessions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "poker_seats_owner"
  on public.poker_session_seats for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "poker_obs_owner"
  on public.poker_hand_observations for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
