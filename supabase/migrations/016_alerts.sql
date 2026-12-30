-- 016: 예약 오픈 알림 · 푸시 · 회원 알림 설정 (12/30, 최종 프로젝트 업데이트 6).
--  booking_open : 팝업의 '예약이 열리는 일시'. 회원이 제보(pending) → 관리자가 확인(approved) 하면 상세 · 종 · 푸시에 쓰인다.
--                 관리자가 직접 넣으면 바로 approved. 거부(rejected) · 지우기(cleared) 도 새 행. append-only.
--  push_subs    : 회원이 '이 기기에서 푸시 받기' 를 켠 브라우저의 푸시 주소 (끄면 status = deleted 새 행).
--  alert_prefs  : 회원마다 알림 켜기/끄기 (예약 오픈 · 팝업 오픈 · 종료). 행이 없으면 모두 켜짐.
-- 세 표 모두 anon 은 SELECT · INSERT 만. 탈퇴하면 purge_withdrawn 이 push_subs · alert_prefs 를 지운다.
create table if not exists public.booking_open (
  row_id         text primary key,
  entry_id       text not null,
  revision       integer not null check (revision >= 1),
  status         text not null default 'active' check (status in ('active', 'deleted')),
  updated_at     timestamptz not null default now(),
  cafe_id        text not null default '' check (char_length(cafe_id) <= 64),
  open_at        text not null default '' check (char_length(open_at) <= 16),   -- 'YYYY-MM-DDTHH:MM' (한국 시간)
  reporter       text not null default '' check (char_length(reporter) <= 80),
  reporter_nick  text not null default '' check (char_length(reporter_nick) <= 60),
  decision       text not null default 'pending' check (decision in ('pending', 'approved', 'rejected', 'cleared')),
  decided_at     text not null default '',
  unique (entry_id, revision)
);
create index if not exists booking_open_entry_idx on public.booking_open (entry_id);
create index if not exists booking_open_cafe_idx on public.booking_open (cafe_id);

create table if not exists public.push_subs (
  row_id      text primary key,
  entry_id    text not null,
  revision    integer not null check (revision >= 1),
  status      text not null default 'active' check (status in ('active', 'deleted')),
  updated_at  timestamptz not null default now(),
  member      text not null default '' check (char_length(member) <= 80),
  endpoint    text not null default '' check (char_length(endpoint) <= 1000),
  p256dh      text not null default '' check (char_length(p256dh) <= 200),
  auth        text not null default '' check (char_length(auth) <= 100),
  unique (entry_id, revision)
);
create index if not exists push_subs_entry_idx on public.push_subs (entry_id);
create index if not exists push_subs_member_idx on public.push_subs (member);

create table if not exists public.alert_prefs (
  row_id      text primary key,
  entry_id    text not null,
  revision    integer not null check (revision >= 1),
  status      text not null default 'active' check (status in ('active', 'deleted')),
  updated_at  timestamptz not null default now(),
  on_booking  text not null default '1' check (on_booking in ('0', '1')),
  on_open     text not null default '1' check (on_open in ('0', '1')),
  on_end      text not null default '1' check (on_end in ('0', '1')),
  unique (entry_id, revision)
);
create index if not exists alert_prefs_entry_idx on public.alert_prefs (entry_id);

do $$
declare t text;
begin
  foreach t in array array['booking_open', 'push_subs', 'alert_prefs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('create policy %I on public.%I for select to anon, authenticated using (true)', t || '_select', t);
    execute format('create policy %I on public.%I for insert to anon, authenticated with check (true)', t || '_insert', t);
    execute format('grant select, insert on public.%I to anon, authenticated', t);
    execute format('revoke update, delete, truncate on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- 탈퇴 직후 파기에 푸시 주소 · 알림 설정 · 예약 오픈 제보자 이름을 더한다 (009 의 함수를 같은 이름으로 바꿔 끼운다)
create or replace function public.purge_withdrawn(p_member_key text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  last_status text;
  tag text := '#m' || left(p_member_key, 4);
begin
  select status into last_status from public.members
   where entry_id = p_member_key order by revision desc limit 1;
  if last_status is distinct from 'deleted' then
    return false;                                   -- 탈퇴한 회원만
  end if;
  update public.members set nickname = '', avatar = '' where entry_id = p_member_key;
  update public.reviews set nickname = '탈퇴한 회원' || tag where right(nickname, length(tag)) = tag;
  update public.del_requests set requester_nick = '' where requester = p_member_key;
  update public.booking_open set reporter_nick = '' where reporter = p_member_key;
  delete from public.visits where member = p_member_key;
  delete from public.notices where target = p_member_key;
  delete from public.member_credentials where member_key = p_member_key;
  delete from public.push_subs where member = p_member_key;
  delete from public.alert_prefs where entry_id = p_member_key;
  return true;
end $$;
revoke all on function public.purge_withdrawn(text) from public;
grant execute on function public.purge_withdrawn(text) to anon, authenticated;
