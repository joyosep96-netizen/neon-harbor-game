-- Supabase SQL Editor에 붙여넣어 실행하세요. (현상금 순위표)
create table if not exists public.bounties (
  id         bigint generated always as identity primary key,
  name       text   not null check (char_length(name) between 1 and 12),
  bounty     int    not null check (bounty between 0 and 2000000),
  created_at timestamptz not null default now()
);

alter table public.bounties enable row level security;

-- 누구나 순위 조회/등록 가능 (수정·삭제 불가)
create policy "bounties_select" on public.bounties for select using (true);
create policy "bounties_insert" on public.bounties for insert with check (true);

create index if not exists bounties_bounty_idx on public.bounties (bounty desc);
