-- Additive production release audit and append-only import for Changhua.
create table if not exists public.moi_production_release_attempts (
  id bigint generated always as identity primary key,
  period date not null,
  archive_sha256 text check (archive_sha256 ~ '^[a-f0-9]{64}$'),
  job_id text not null check (job_id ~ '^[0-9]{1,20}:[0-9]{1,8}$'),
  status text not null check (status in ('db_verified','review','verified','failed')),
  summary jsonb not null check (jsonb_typeof(summary)='object' and octet_length(summary::text) <= 8000),
  created_at timestamptz not null default now()
);
alter table public.moi_production_release_attempts enable row level security;
revoke all on public.moi_production_release_attempts from public, anon, authenticated;
grant select,insert on public.moi_production_release_attempts to service_role;
grant usage, select on sequence public.moi_production_release_attempts_id_seq to service_role;

create or replace function public.moi_production_current_release(
 p_period date, p_archive_sha text, p_job_id text, p_items jsonb, p_write boolean default false
) returns jsonb
language plpgsql
set search_path = public,pg_temp
as $fn$
declare x jsonb; m jsonb; d jsonb; txid bigint; next_m bigint; next_d bigint;
 prev public.moi_real_price_transactions%rowtype;
 input_hashes text[]; stored_hashes text[];
 report jsonb; keys_seen text[]:='{}';
 n_sale integer:=0; n_presale integer:=0; new_sale integer:=0; new_presale integer:=0;
 matched integer:=0; missing integer:=0; conflicts integer:=0; details integer:=0; expected_details integer:=0;
 sale_details integer:=0; presale_details integer:=0;
begin
 if current_user <> 'postgres' and auth.role() is distinct from 'service_role' then raise exception 'service_role only'; end if;
 if p_period is null or extract(day from p_period) not in (1,11,21)
  or p_archive_sha is null or p_archive_sha !~ '^[a-f0-9]{64}$'
  or p_job_id is null or p_job_id !~ '^[0-9]{1,20}:[0-9]{1,8}$'
  or jsonb_typeof(p_items) is distinct from 'array'
  or jsonb_array_length(p_items) not between 2 and 800 then raise exception 'invalid release input'; end if;
 if p_write then
  if pg_database_size(current_database())>7000000000 then raise exception 'capacity guard'; end if;
  perform set_config('lock_timeout','2500ms',true);
  lock table public.moi_real_price_transactions, public.moi_transaction_details in share row exclusive mode;
  select greatest(coalesce(max(id),0),100000000) into next_m from public.moi_real_price_transactions;
  select greatest(coalesce(max(id),0),100000000) into next_d from public.moi_transaction_details;
 end if;
 for x in select value from jsonb_array_elements(p_items) loop
  m:=x->'master';
  if m->>'county' is distinct from '彰化縣'
   or (m->>'dataset_type' is distinct from 'sale' and m->>'dataset_type' is distinct from 'presale')
   or m->>'source_key' is null or m->>'source_key' !~ '^n:[ab]:[A-Z0-9]{19}$'
   or left(m->>'source_key',4) is distinct from (case when m->>'dataset_type'='sale' then 'n:a:' else 'n:b:' end)
   or substring(m->>'source_key',5) is distinct from trim(m->'raw_record'->>'編號')
   or m->>'source_fingerprint' is null or m->>'source_fingerprint' !~ '^[a-f0-9]{64}$'
   or coalesce(m->>'district','')='' or m->>'transaction_date' is null
   or jsonb_typeof(m->'raw_record') is distinct from 'object'
   or jsonb_typeof(x->'details') is distinct from 'array'
   or jsonb_array_length(x->'details') not between 1 and 100
   or (m->>'source_key')=any(keys_seen) then raise exception 'invalid master scope or detail count'; end if;
  keys_seen:=array_append(keys_seen,m->>'source_key');
  if m->>'dataset_type'='sale' then n_sale:=n_sale+1; sale_details:=sale_details+jsonb_array_length(x->'details');
  else n_presale:=n_presale+1; presale_details:=presale_details+jsonb_array_length(x->'details');end if;
  expected_details:=expected_details+jsonb_array_length(x->'details');
  if expected_details>6000 then raise exception 'too many details for bounded release';end if;
  if exists (
   select 1 from jsonb_array_elements(x->'details') item
   where coalesce(item->>'detail_type','') not in ('land','building','parking')
    or coalesce(item->>'source_key','') !~ '^n_lvr_land_[ab]_(land|build|park)[.]csv:[0-9]+$'
    or left(item->>'source_key',12) is distinct from ('n_lvr_land_'||substring(m->>'source_key',3,1))
    or substring(m->>'source_key',5) is distinct from trim(item->'raw_record'->>'編號')
    or jsonb_typeof(item->'raw_record') is distinct from 'object'
    or coalesce(item->>'fingerprint','') !~ '^[a-f0-9]{64}$'
  ) or (select count(distinct item->>'source_key') from jsonb_array_elements(x->'details') item) <> jsonb_array_length(x->'details')
  then raise exception 'invalid detail scope'; end if;
  select array_agg((item->>'detail_type')||':'||(item->>'fingerprint') order by (item->>'detail_type'), (item->>'fingerprint'))
   into input_hashes from jsonb_array_elements(x->'details') item;
  select * into prev from public.moi_real_price_transactions t where t.source_record_key=m->>'source_key';
  if found then
   select array_agg(detail_type||':'||source_row_hash order by detail_type,source_row_hash) into stored_hashes
    from public.moi_transaction_details where transaction_id=prev.id;
   if prev.county is distinct from '彰化縣' or prev.dataset_type is distinct from m->>'dataset_type'
    or prev.source_record_fingerprint is distinct from m->>'source_fingerprint'
    or prev.raw_record is distinct from m->'raw_record'
    or prev.total_price_ntd is distinct from (m->>'amount_ntd')::numeric
    or prev.unit_price_ntd_per_sqm is distinct from (m->>'unit_price')::numeric
    or stored_hashes is distinct from input_hashes then conflicts:=conflicts+1;
   else matched:=matched+1;end if;
   continue;
  end if;
  missing:=missing+1;
  if not p_write then continue;end if;
  next_m:=next_m+1;
  insert into public.moi_real_price_transactions(id,source_record_key,county,district,transaction_date,dataset_type,target_category,
   address_display,total_price_ntd,unit_price_ntd_per_sqm,land_area_sqm,building_area_sqm,parking_price_ntd,
   building_pattern,floor_display,community_name,land_section,building_age_years,source_period_date,raw_record,source_record_fingerprint)
  overriding system value values(next_m,m->>'source_key',m->>'county',m->>'district',(m->>'transaction_date')::date,m->>'dataset_type',m->>'target_category',
   m->>'address_display',(m->>'amount_ntd')::numeric,(m->>'unit_price')::numeric,(m->>'land_sqm')::numeric,
   (m->>'building_sqm')::numeric,(m->>'parking_price')::numeric,m->>'building_type',m->>'floor_display',m->>'community_name',
   m->>'land_section',(m->>'building_age')::numeric,p_period,m->'raw_record',m->>'source_fingerprint') returning id into txid;
  for d in select value from jsonb_array_elements(x->'details') loop
   next_d:=next_d+1;
   insert into public.moi_transaction_details(id,transaction_id,detail_type,source_detail_key,source_row_hash,detail_area_sqm,
    section_name,parcel_number,building_number,raw_record,ownership_share_numerator,ownership_share_denominator,parking_type,parking_price_ntd,parking_floor)
   overriding system value values(next_d,txid,d->>'detail_type',d->>'source_key',d->>'fingerprint',(d->>'area')::numeric,
    d->>'section',d->>'parcel',d->>'building_number',d->'raw_record',(d->>'share_numerator')::bigint,(d->>'share_denominator')::bigint,
    d->>'parking_type',(d->>'parking_price')::bigint,d->>'parking_floor');
   details:=details+1;
  end loop;
  if m->>'dataset_type'='sale' then new_sale:=new_sale+1;else new_presale:=new_presale+1;end if;
 end loop;
 if n_sale=0 or n_presale=0 then raise exception 'both datasets need a nonempty inventory';end if;
 if p_write and matched+new_sale+new_presale+conflicts<>n_sale+n_presale then raise exception 'release reconciliation failed';end if;
 report:=jsonb_build_object('sale_expected',n_sale,'presale_expected',n_presale,'sale_details_expected',sale_details,
  'presale_details_expected',presale_details,'matched',matched,'missing_before',missing,'conflicts',conflicts,
  'sale_added',new_sale,'presale_added',new_presale,'details_added',details,
  'status',case when conflicts>0 then 'review' when p_write then 'db_verified' else 'dry_run' end);
 if p_write then
  insert into public.moi_production_release_attempts(period,archive_sha256,job_id,status,summary)
   values(p_period,p_archive_sha,p_job_id,report->>'status',report);
 end if;
 return report;
end;
$fn$;
revoke all on function public.moi_production_current_release(date,text,text,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.moi_production_current_release(date,text,text,jsonb,boolean) to service_role;
