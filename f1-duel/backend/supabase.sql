-- Supabase schema & RLS policies for F1 DUEL Global Leaderboard
-- Run this in the Supabase SQL Editor, then paste your Project URL + anon key
-- into f1-duel/js/global-config.js or the Leaderboard Cloud Sync panel.

create table if not exists public.f1_duel_races (
  id text primary key,
  player1 text not null check (char_length(trim(player1)) between 1 and 24),
  player2 text not null default '' check (char_length(trim(player2)) <= 24),
  lap_count integer not null check (lap_count between 1 and 999),
  player1_laps double precision[] not null,
  player2_laps double precision[] not null default '{}',
  player1_total double precision not null check (player1_total >= 0),
  player2_total double precision not null default 0 check (player2_total >= 0),
  total_time double precision not null check (total_time >= 0),
  first_place text not null default '',
  second_place text not null default '',
  timestamp bigint not null,
  date timestamptz not null default now()
);

create index if not exists f1_duel_races_timestamp_idx
  on public.f1_duel_races (timestamp desc);

alter table public.f1_duel_races enable row level security;

create policy "Public read access"
  on public.f1_duel_races
  for select
  to anon
  using (true);

create policy "Public insert race records"
  on public.f1_duel_races
  for insert
  to anon
  with check (
    array_length(player1_laps, 1) >= 1
    and (
      (char_length(trim(player2)) = 0 and coalesce(array_length(player2_laps, 1), 0) = 0)
      or (lower(trim(player1)) <> lower(trim(player2)) and array_length(player2_laps, 1) >= 1)
    )
  );
