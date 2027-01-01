-- Apply to staging first. No seed rows, no production mutation.
begin;
create table if not exists public.secretary_personal_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade,
 briefing_time time not null default '08:00',
 morning_time time not null default '05:00',
 morning_enabled boolean not null default false,
 morning_label text not null default '晨間運動（游泳或公路車擇一）' check (length(btrim(morning_label)) between 1 and 120),
 updated_at timestamptz not null default now()
);
create table if not exists public.secretary_personal_activities (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 activity_date date not null,
 category text not null check (category in ('swimming','cycling','exercise','rest','personal','other')),
 start_time time,
 duration_minutes integer check (duration_minutes between 1 and 1440),
 distance_km numeric(7,2) check (distance_km between 0 and 2000),
 status text not null check (status in ('planned','completed','cancelled')),
 notes text check (length(notes)<=1000),
 source text check (length(source)<=1500),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (status='completed' or (duration_minutes is null and distance_km is null))
);
create index if not exists secretary_personal_user_date_idx on public.secretary_personal_activities(user_id,activity_date desc);
alter table public.secretary_personal_preferences enable row level security;
alter table public.secretary_personal_activities enable row level security;
revoke all on public.secretary_personal_preferences,public.secretary_personal_activities from public,anon,authenticated;
grant select,insert,update on public.secretary_personal_preferences,public.secretary_personal_activities to authenticated;
-- Each account owns personal rows. Even other CRM administrators cannot see them via authenticated access.
create policy secretary_prefs_read on public.secretary_personal_preferences for select to authenticated using ((select auth.uid())=user_id and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.deleted_at is null and p.role in ('editor','admin','owner')));
create policy secretary_prefs_insert on public.secretary_personal_preferences for insert to authenticated with check ((select auth.uid())=user_id and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.deleted_at is null and p.role in ('editor','admin','owner')));
create policy secretary_prefs_update on public.secretary_personal_preferences for update to authenticated using ((select auth.uid())=user_id and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.deleted_at is null and p.role in ('editor','admin','owner'))) with check ((select auth.uid())=user_id and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.deleted_at is null and p.role in ('editor','admin','owner')));
create policy secretary_activity_read on public.secretary_personal_activities for select to authenticated using ((select auth.uid())=user_id and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.deleted_at is null and p.role in ('editor','admin','owner')));
create policy secretary_activity_insert on public.secretary_personal_activities for insert to authenticated with check ((select auth.uid())=user_id and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.deleted_at is null and p.role in ('editor','admin','owner')));
create policy secretary_activity_update on public.secretary_personal_activities for update to authenticated using ((select auth.uid())=user_id and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.deleted_at is null and p.role in ('editor','admin','owner'))) with check ((select auth.uid())=user_id and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.deleted_at is null and p.role in ('editor','admin','owner')));
commit;
