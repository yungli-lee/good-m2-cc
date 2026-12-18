-- P1: editable, review-gated district rules. No property changes.
create table public.school_district_rules (
  id uuid primary key default gen_random_uuid(),
  source_key text unique,
  source_row_key text,
  level text not null check (level in ('elementary','junior')),
  town text,
  village text,
  neighbor_mode text not null default 'complex' check (neighbor_mode in ('all','include','exclude','complex')),
  neighbor_numbers integer[] not null default '{}',
  address_condition text not null default '',
  rule_kind text not null check (rule_kind in ('basic','shared','mixed','free')),
  school_names text[] not null check (cardinality(school_names) > 0 and array_position(school_names, null) is null),
  source_school text,
  source_page integer,
  source_date date,
  source_document text,
  source_text text,
  source_clause text,
  review_status text not null default 'pending' check (review_status in ('pending','confirmed')),
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  check (neighbor_mode not in ('include','exclude') or cardinality(neighbor_numbers)>0),
  check (rule_kind <> 'shared' or cardinality(school_names)>=2),
  check (review_status <> 'confirmed' or (town is not null and neighbor_mode <> 'complex' and rule_kind not in ('mixed','free')))
);
create index school_district_rules_geo_idx on public.school_district_rules(level,town,village) where active;
create table public.school_district_rule_history (
  id bigint generated always as identity primary key,
  rule_id uuid not null references public.school_district_rules(id),
  changed_at timestamptz not null default now(),
  changed_by uuid,
  operation text not null check (operation in ('INSERT','UPDATE')),
  before_data jsonb,
  after_data jsonb not null
);
create index school_district_history_rule_idx on public.school_district_rule_history(rule_id,changed_at desc);
alter table public.school_district_rules enable row level security;
alter table public.school_district_rule_history enable row level security;
revoke all on public.school_district_rules, public.school_district_rule_history from anon, authenticated;
grant select, insert, update on public.school_district_rules to authenticated;
grant select on public.school_district_rule_history to authenticated;
create policy school_district_read on public.school_district_rules for select to authenticated using (public.is_admin_role(array['editor','admin','owner']));
create policy school_district_insert on public.school_district_rules for insert to authenticated with check (public.is_admin_role(array['admin','owner']));
create policy school_district_update on public.school_district_rules for update to authenticated using (public.is_admin_role(array['admin','owner'])) with check (public.is_admin_role(array['admin','owner']));
create policy school_district_history_read on public.school_district_rule_history for select to authenticated using (public.is_admin_role(array['admin','owner']));
create schema if not exists school_district_private;
revoke all on schema school_district_private from public, anon, authenticated;
create function school_district_private.stamp_rule() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if row(new.source_key,new.source_row_key,new.source_school,new.source_page,new.source_date,new.source_document,new.source_text,new.source_clause)
       is distinct from row(old.source_key,old.source_row_key,old.source_school,old.source_page,old.source_date,old.source_document,old.source_text,old.source_clause) then
      raise exception 'Official source provenance is immutable';
    end if;
  end if;
  new.updated_at := clock_timestamp();
  new.updated_by := auth.uid();
  return new;
end;
$$;
create function school_district_private.log_rule() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.school_district_rule_history(rule_id,changed_by,operation,before_data,after_data)
  values(new.id,auth.uid(),tg_op,case when tg_op='UPDATE' then to_jsonb(old) else null end,to_jsonb(new));
  return new;
end;
$$;
revoke all on function school_district_private.stamp_rule(), school_district_private.log_rule() from public, anon, authenticated;
create trigger school_district_stamp before insert or update on public.school_district_rules for each row execute function school_district_private.stamp_rule();
create trigger school_district_history after insert or update on public.school_district_rules for each row execute function school_district_private.log_rule();
