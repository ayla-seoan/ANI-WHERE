-- 014: 화면 이벤트 기록 (12/28, 최종 프로젝트 · 출시 전후 비교용).
-- 이름 · 연락처 · IP 는 받지 않는다. anon = 브라우저마다 무작위 번호(localStorage), sess = 탭을 연 동안의 무작위 번호.
-- name: detail_view(상세 열기, ms = 첫 화면부터 걸린 시간) · link_official(참고 웹사이트 누름) · calendar_open · bookmark_on
-- append-only (anon 은 SELECT · INSERT 만). 고치거나 지우는 정책은 없다.
create table if not exists public.events (
  row_id      text primary key,
  entry_id    text not null,
  revision    integer not null check (revision >= 1),
  status      text not null default 'active' check (status in ('active', 'deleted')),
  updated_at  timestamptz not null default now(),
  name        text not null default '' check (char_length(name) <= 32),
  anon        text not null default '' check (char_length(anon) <= 40),
  sess        text not null default '' check (char_length(sess) <= 40),
  cafe_id     text not null default '' check (char_length(cafe_id) <= 64),
  path        text not null default '' check (char_length(path) <= 120),
  ms          integer not null default 0 check (ms >= 0),
  unique (entry_id, revision)
);
create index if not exists events_name_time_idx on public.events (name, updated_at);

alter table public.events enable row level security;
drop policy if exists events_select on public.events;
drop policy if exists events_insert on public.events;
create policy events_select on public.events for select to anon, authenticated using (true);
create policy events_insert on public.events for insert to anon, authenticated with check (true);
grant select, insert on public.events to anon, authenticated;
revoke update, delete, truncate on public.events from anon, authenticated;
