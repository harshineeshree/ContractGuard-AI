-- ContractGuard AI: private history per user.
--
-- Run once, in the Supabase dashboard's SQL editor or through the Supabase
-- MCP server. Safe to run again.
--
-- Afterwards:
--   * the public (publishable) key on its own can read or change nothing;
--   * a signed-in user can only read, add and delete their own contracts
--     and risks;
--   * rows saved before this change have no owner, so nobody sees them.

begin;

-- 1. Each row belongs to the user who analyzed the contract.
alter table public.contracts
  add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.contracts
  alter column user_id set default auth.uid();

alter table public.contract_risks
  add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.contract_risks
  alter column user_id set default auth.uid();

create index if not exists contracts_user_id_created_at_idx
  on public.contracts (user_id, created_at desc);
create index if not exists contract_risks_user_id_idx
  on public.contract_risks (user_id);
create index if not exists contract_risks_contract_id_idx
  on public.contract_risks (contract_id);

-- 2. Remove older policies on these tables; they may allow public access.
do $$
declare
  p record;
begin
  for p in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and tablename in ('contracts', 'contract_risks')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end
$$;

-- 3. Row level security on.
alter table public.contracts enable row level security;
alter table public.contract_risks enable row level security;

-- 4. Only signed-in users may reach these tables at all...
revoke all on table public.contracts, public.contract_risks from anon, authenticated;
grant select, insert, delete on table public.contracts, public.contract_risks to authenticated;

-- 5. ...and only their own rows.
create policy "Users read their own contracts"
  on public.contracts for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users add their own contracts"
  on public.contracts for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own contracts"
  on public.contracts for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users read their own risks"
  on public.contract_risks for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users add risks to their own contracts"
  on public.contract_risks for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.contracts c
      where c.id = contract_id
        and c.user_id = (select auth.uid())
    )
  );

create policy "Users delete their own risks"
  on public.contract_risks for delete to authenticated
  using ((select auth.uid()) = user_id);

commit;
