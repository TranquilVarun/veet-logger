-- Run the entire file as postgres on a disposable Supabase project after migration.
-- This exercises database permissions, independent of the Auth HTTP endpoints.
begin;

insert into auth.users (id) values
  ('10000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000002');

set local role service_role;
insert into public.profiles (id, participant_code) values
  ('10000000-0000-4000-8000-000000000001', 'SYNTHETIC-A'),
  ('10000000-0000-4000-8000-000000000002', 'SYNTHETIC-B');

set local role anon;
do $$
begin
  if has_table_privilege('public.entries', 'SELECT, INSERT, UPDATE, DELETE')
     or has_table_privilege('public.profiles', 'SELECT, INSERT, UPDATE, DELETE') then
    raise exception 'Anonymous access to study tables';
  end if;
end;
$$;

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}';
insert into public.entries (id, user_id, occurred_at, ended_at, labels)
values ('20000000-0000-4000-8000-000000000001', auth.uid(),
        '2020-01-01 11:00Z', '2020-01-01 11:10Z', '{"screen":["Phone","Laptop"]}');

set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$
declare
  a constant uuid := '10000000-0000-4000-8000-000000000001';
  own_entry constant uuid := '20000000-0000-4000-8000-000000000002';
begin
  if (select count(*) from public.profiles) <> 1 or
     not exists (select from public.profiles where participant_code = 'SYNTHETIC-B') then
    raise exception 'Expected only profile B';
  end if;
  if has_table_privilege('public.profiles', 'INSERT, UPDATE, DELETE, TRUNCATE')
     or has_table_privilege('public.entries', 'TRUNCATE') then
    raise exception 'Unexpected privileges for participants';
  end if;
  if exists (select from public.entries) then raise exception 'Read entry A'; end if;
  update public.entries set note = 'changed' where user_id = a;
  if found then raise exception 'Edited entry A'; end if;
  delete from public.entries where user_id = a;
  if found then raise exception 'Deleted entry A'; end if;
  begin
    insert into public.entries (user_id, occurred_at) values (a, now());
    raise exception 'Created entry for A';
  exception when insufficient_privilege then null;
  end;

  insert into public.entries (id, user_id, occurred_at) values (own_entry, auth.uid(), now());
  insert into public.entries (id, user_id, occurred_at, note)
    values (own_entry, auth.uid(), now(), 'edited')
    on conflict (id) do update set note = excluded.note;
  if not exists (select from public.entries where id = own_entry and note = 'edited') then
    raise exception 'Could not read own edit';
  end if;
  begin
    update public.entries set user_id = a where id = own_entry;
    raise exception 'Transferred entry to A';
  exception when insufficient_privilege then null;
  end;
  delete from public.entries where id = own_entry;
  if not found then raise exception 'Could not delete own entry'; end if;
end;
$$;

set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
begin
  if not exists (select from public.entries
                 where id = '20000000-0000-4000-8000-000000000001' and note is null) then
    raise exception 'Entry A was changed or is unavailable';
  end if;
end;
$$;
rollback;
