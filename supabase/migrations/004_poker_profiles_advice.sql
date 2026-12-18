-- Mission 13: behavior-only player profiles and structured exploit advice.
-- Incremental on top of 003_poker_analyzer.sql. Safe to re-run: every
-- statement is guarded with IF NOT EXISTS / DROP ... IF EXISTS.
-- Run this in Supabase Dashboard → SQL Editor after 003.
--
-- Privacy boundary: profiles hold table behavior only (positions, actions,
-- sizing, board texture, sample size, advice). appearance_tags (from 003)
-- must stay empty, raw_note is capped at 140 characters and is never sent to
-- the AI provider.

-- 1. poker_players: aggregated stats and advice bookkeeping ---------------

alter table public.poker_players
  add column if not exists stats jsonb not null default '{}'::jsonb,
  add column if not exists confidence text not null default 'low',
  add column if not exists last_advice_source text not null default 'none',
  add column if not exists last_analyzed_at timestamptz;

alter table public.poker_players
  drop constraint if exists poker_players_confidence_check;
alter table public.poker_players
  add constraint poker_players_confidence_check
  check (confidence in ('low', 'medium', 'high'));

alter table public.poker_players
  drop constraint if exists poker_players_last_advice_source_check;
alter table public.poker_players
  add constraint poker_players_last_advice_source_check
  check (last_advice_source in ('gemini', 'rules', 'none'));

-- Behavior-only profiles: no appearance descriptions. NOT VALID so rows that
-- already hold tags (entered with the 003-era UI) do not block this
-- migration; every new insert/update is still checked.
alter table public.poker_players
  drop constraint if exists poker_players_no_appearance_check;
alter table public.poker_players
  add constraint poker_players_no_appearance_check
  check (cardinality(appearance_tags) = 0) not valid;

-- 2. poker_hand_observations: table context -------------------------------

alter table public.poker_hand_observations
  add column if not exists stakes_label text not null default '',
  add column if not exists straddle text not null default '',
  add column if not exists board_texture text not null default '',
  add column if not exists pot_type text not null default '',
  add column if not exists multiway boolean not null default false;

alter table public.poker_hand_observations
  drop constraint if exists poker_obs_straddle_check;
alter table public.poker_hand_observations
  add constraint poker_obs_straddle_check
  check (straddle in ('', 'none', 'utg', 'button', 'auto'));

alter table public.poker_hand_observations
  drop constraint if exists poker_obs_board_texture_check;
alter table public.poker_hand_observations
  add constraint poker_obs_board_texture_check
  check (board_texture in ('', 'dry', 'semi_wet', 'wet', 'paired', 'monotone'));

alter table public.poker_hand_observations
  drop constraint if exists poker_obs_pot_type_check;
alter table public.poker_hand_observations
  add constraint poker_obs_pot_type_check
  check (pot_type in ('', 'limped', 'srp', '3bp', '4bp'));

alter table public.poker_hand_observations
  drop constraint if exists poker_obs_stakes_label_check;
alter table public.poker_hand_observations
  add constraint poker_obs_stakes_label_check
  check (char_length(stakes_label) <= 20);

-- NOT VALID: older notes may be longer; new rows are capped.
alter table public.poker_hand_observations
  drop constraint if exists poker_obs_raw_note_length_check;
alter table public.poker_hand_observations
  add constraint poker_obs_raw_note_length_check
  check (raw_note is null or char_length(raw_note) <= 140) not valid;

-- 3. poker_exploit_advice: append-only advice history ---------------------

create table if not exists public.poker_exploit_advice (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  player_id uuid not null references public.poker_players (id) on delete cascade,
  observation_id uuid references public.poker_hand_observations (id) on delete set null,
  source text not null check (source in ('gemini', 'rules')),
  model text,
  prompt_version text not null default '',
  archetype_tag text not null default '待观察',
  color_code text not null default 'gray' check (color_code in ('red', 'blue', 'green', 'gray')),
  confidence text not null default 'low' check (confidence in ('low', 'medium', 'high')),
  drift_warning boolean not null default false,
  sample_count int not null default 0,
  advice jsonb not null default '{}'::jsonb,
  error_code text,
  created_at timestamptz not null default now()
);

create index if not exists poker_advice_player_idx
  on public.poker_exploit_advice (player_id, created_at desc);
create index if not exists poker_advice_user_idx
  on public.poker_exploit_advice (user_id);

alter table public.poker_exploit_advice enable row level security;

drop policy if exists "poker_advice_owner" on public.poker_exploit_advice;
create policy "poker_advice_owner"
  on public.poker_exploit_advice for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
