begin;
alter table public.secretary_personal_activities drop constraint secretary_personal_activities_category_check;
alter table public.secretary_personal_activities add constraint secretary_personal_activities_category_check check (category in ('swimming','cycling','exercise','rest','personal','work','other'));
create table public.secretary_inbox (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 raw_text text not null check(length(btrim(raw_text)) between 1 and 1500),
 segments jsonb not null default '[]'::jsonb check(jsonb_typeof(segments)='array' and jsonb_array_length(segments)<=4),
 state text not null default 'open' check(state in ('open','processed')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index secretary_inbox_user_created_idx on public.secretary_inbox(user_id,created_at desc);
alter table public.secretary_inbox enable row level security;
revoke all on public.secretary_inbox from public,anon,authenticated;
grant select,insert,update on public.secretary_inbox to authenticated;
create policy secretary_inbox_read on public.secretary_inbox for select to authenticated using ((select auth.uid())=user_id and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.deleted_at is null and p.role in ('editor','admin','owner')));
create policy secretary_inbox_insert on public.secretary_inbox for insert to authenticated with check ((select auth.uid())=user_id and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.deleted_at is null and p.role in ('editor','admin','owner')));
create policy secretary_inbox_update on public.secretary_inbox for update to authenticated using ((select auth.uid())=user_id and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.deleted_at is null and p.role in ('editor','admin','owner'))) with check ((select auth.uid())=user_id and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.deleted_at is null and p.role in ('editor','admin','owner')));
commit;