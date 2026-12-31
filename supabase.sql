-- Run once in SQL Editor. Re-running preserves existing backups.
begin;
create table if not exists public.raise_backups (
 user_id uuid primary key references auth.users(id) on delete cascade,
 payload jsonb not null, updated_at timestamptz not null default now()
);
create table if not exists public.raise_items (
 user_id uuid not null references auth.users(id) on delete cascade,
 item_key text not null, payload jsonb not null, revision bigint not null,
 primary key(user_id,item_key)
);
create index if not exists raise_delta on public.raise_items(user_id,revision);
create table if not exists public.raise_history (
 user_id uuid not null references auth.users(id) on delete cascade,
 revision bigint not null, saved_at timestamptz not null,
 undo jsonb not null, primary key(user_id,revision)
);
do $$
declare t text;
begin
 foreach t in array array['raise_backups','raise_items','raise_history'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public, anon, authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('drop policy if exists raise_owner on public.%I',t);
  execute format('create policy raise_owner on public.%I for select to authenticated using ((select auth.uid()) = user_id)',t);
 end loop;
end $$;
drop policy if exists "Insert own backup" on public.raise_backups;
drop policy if exists "Update own backup" on public.raise_backups;

-- The caller never supplies an owner. Serialize changes per account and check
-- the revision in the same transaction as the undo log and delta write.
create or replace function public.raise_sync(
 since_rev bigint default 0, changes jsonb default null, restore_rev bigint default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 owner_id uuid := auth.uid();
 head bigint;
 stamp timestamptz;
 patch jsonb;
 before_values jsonb;
 past record;
begin
 if owner_id is null then raise exception 'Sign in required'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 42));
 select revision,saved_at into head,stamp from public.raise_history
 where user_id=owner_id order by revision desc limit 1;
 head:=coalesce(head,0);
 if changes is not null then
  if since_rev is distinct from head then raise exception 'Cloud changed. Sync again.'; end if;
  if jsonb_typeof(changes)<>'object' or changes='{}'::jsonb then raise exception 'Invalid patch'; end if;
  if head=0 and not (changes ? 'created' and changes ? 'order' and changes ? 'p:name') then
   raise exception 'Missing initial profile';
  end if;
  if exists(select 1 from jsonb_each(changes) e where
    e.key !~ '^(created|order|p:(name|avatar|bio|theme)|[ad]:[A-Za-z0-9_-]{1,100}|r:[A-Za-z0-9_-]{1,100}[|][0-9]{4}-[0-9]{2}-[0-9]{2}|j:[0-9]{4}-[0-9]{2}-[0-9]{2})$'
    or (e.value='null'::jsonb and left(e.key,2) not in ('r:','j:'))) then
   raise exception 'Invalid item key or deletion';
  end if;
  select jsonb_object_agg(k.item_key,i.payload) into before_values
  from jsonb_object_keys(changes) k(item_key) left join public.raise_items i
  on i.user_id=owner_id and i.item_key=k.item_key;
  head:=head+1;
  stamp:=clock_timestamp();
  insert into public.raise_items(user_id,item_key,payload,revision)
   select owner_id,key,value,head from jsonb_each(changes)
   on conflict(user_id,item_key) do update set payload=excluded.payload,revision=excluded.revision;
  insert into public.raise_history values(owner_id,head,stamp,coalesce(before_values,'{}'));
  -- Keep at most 30 commits and 8 MiB of undo data, newest first.
  delete from public.raise_history where user_id=owner_id and revision in (
   select revision from (
    select revision,sum(pg_column_size(undo)) over(order by revision desc) as bytes
    from public.raise_history where user_id=owner_id
   ) q where revision<=head-30 or (bytes>8388608 and revision<head)
  );
  return jsonb_build_object('rev',head,'saved',stamp);
 end if;
 if restore_rev=-1 or head=0 then
  return jsonb_build_object('countdowns',true,'rev',0,'legacy',(select payload from public.raise_backups where user_id=owner_id));
 end if;
 if since_rev>head then raise exception 'Cloud revision moved backwards'; end if;
 select coalesce(jsonb_object_agg(item_key,payload),'{}'::jsonb) into patch
 from public.raise_items where user_id=owner_id and (restore_rev is not null or revision>since_rev);
 if restore_rev is not null then
  if not exists(select 1 from public.raise_history where user_id=owner_id and revision=restore_rev)
   then raise exception 'Version expired'; end if;
  for past in select undo from public.raise_history where user_id=owner_id and revision>restore_rev order by revision desc loop
   patch:=patch || past.undo;
  end loop;
 end if;
 return jsonb_build_object('countdowns',true,'rev',head,'saved',stamp,'items',patch,
  'versions',(select jsonb_agg(jsonb_build_object('rev',revision,'saved',saved_at) order by revision desc)
   from public.raise_history where user_id=owner_id));
end $$;
revoke all on function public.raise_sync(bigint,jsonb,bigint) from public,anon,authenticated;
grant execute on function public.raise_sync(bigint,jsonb,bigint) to authenticated;
notify pgrst,'reload schema';
commit;