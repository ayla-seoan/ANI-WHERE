-- 015: 특전 · 굿즈 소진 제보 (12/29, 최종 프로젝트 업데이트 5).
-- 회원이 '소진됐어요' 를 제보(pending) → 관리자가 확인(approved) 하면 상세에 '특전 소진' · '굿즈 소진' 표시.
-- 거부(rejected) · 표시 끄기(cleared) 도 새 행으로 쌓는다. append-only (anon 은 SELECT · INSERT 만).
-- 삭제 요청(del_requests)과 표를 나눈 까닭: 앱 관리자 화면이 del_requests 승인을 '게시글 삭제' 로 처리한다.
create table if not exists public.soldout (
  row_id         text primary key,
  entry_id       text not null,
  revision       integer not null check (revision >= 1),
  status         text not null default 'active' check (status in ('active', 'deleted')),
  updated_at     timestamptz not null default now(),
  cafe_id        text not null default '' check (char_length(cafe_id) <= 64),
  kind           text not null default '' check (kind in ('특전', '굿즈')),
  reporter       text not null default '' check (char_length(reporter) <= 80),
  reporter_nick  text not null default '' check (char_length(reporter_nick) <= 60),
  decision       text not null default 'pending' check (decision in ('pending', 'approved', 'rejected', 'cleared')),
  decided_at     text not null default '',
  unique (entry_id, revision)
);
create index if not exists soldout_entry_idx on public.soldout (entry_id);
create index if not exists soldout_cafe_idx on public.soldout (cafe_id);

alter table public.soldout enable row level security;
drop policy if exists soldout_select on public.soldout;
drop policy if exists soldout_insert on public.soldout;
create policy soldout_select on public.soldout for select to anon, authenticated using (true);
create policy soldout_insert on public.soldout for insert to anon, authenticated with check (true);
grant select, insert on public.soldout to anon, authenticated;
revoke update, delete, truncate on public.soldout from anon, authenticated;
