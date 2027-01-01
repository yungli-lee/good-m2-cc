begin;
alter table public.secretary_inbox drop constraint secretary_inbox_raw_text_check;
alter table public.secretary_inbox add constraint secretary_inbox_raw_text_check check(length(btrim(raw_text)) between 1 and 5000);
create table public.secretary_line_messages(
 inbox_id uuid primary key references public.secretary_inbox(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 message_id text not null unique check(message_id ~ '^[0-9]{1,40}$'),
 kind text not null check(kind in ('text','image','file')),
 status text not null check(status in ('not_applicable','pending','stored','failed','rejected')),
 file_name text check(length(file_name)<=150),
 storage_path text,
 size_bytes bigint check(size_bytes between 1 and 10485760),
 mime_type text check(mime_type in ('image/jpeg','image/png','application/octet-stream')),
 error_code text,
 created_at timestamptz not null default now(),
 check(storage_path is null or storage_path=user_id::text||'/'||inbox_id::text||'/content')
);
create index secretary_line_messages_user_idx on public.secretary_line_messages(user_id);
alter table public.secretary_line_messages enable row level security;
revoke all on public.secretary_line_messages from public,anon,authenticated;
grant select on public.secretary_line_messages to authenticated;
grant select,insert,update on public.secretary_line_messages to service_role;
grant select,insert,update on public.secretary_inbox to service_role;
create policy secretary_line_messages_read on public.secretary_line_messages for select to authenticated using ((select auth.uid())=user_id and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.deleted_at is null and p.role in ('editor','admin','owner')));
insert into storage.buckets(id,name,public,file_size_limit) values ('secretary-private','secretary-private',false,10485760);
create policy secretary_attachment_read on storage.objects for select to authenticated using (bucket_id='secretary-private' and (storage.foldername(name))[1]=(select auth.uid())::text and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.deleted_at is null and p.role in ('editor','admin','owner')));
-- Only service_role may use this atomic capture RPC. Existing message IDs never get reassigned after re-binding.
create function public.secretary_capture_line_message(p_user_id uuid,p_message_id text,p_kind text,p_raw_text text,p_file_name text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare existing_id uuid; existing_user uuid; new_id uuid;
begin
 if p_message_id !~ '^[0-9]{1,40}$' or p_kind not in ('text','image','file') then return null; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_message_id,0));
 select inbox_id,user_id into existing_id,existing_user from public.secretary_line_messages where message_id=p_message_id;
 if found then if existing_user=p_user_id then return existing_id; else return null; end if;end if;
 insert into public.secretary_inbox(user_id,raw_text) values(p_user_id,p_raw_text) returning id into new_id;
 insert into public.secretary_line_messages(inbox_id,user_id,message_id,kind,status,file_name) values(new_id,p_user_id,p_message_id,p_kind,case when p_kind='text' then 'not_applicable' else 'pending' end,p_file_name);
 return new_id;
end $$;
revoke all on function public.secretary_capture_line_message(uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.secretary_capture_line_message(uuid,text,text,text,text) to service_role;
commit;