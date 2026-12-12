-- Transactions: one row per income/expense item. Each user sees only their own rows.
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  amount numeric(14, 2) not null check (amount > 0),
  category text not null,
  description text not null default '',
  qty numeric,
  unit text,
  tx_date date not null default current_date,
  source text not null default 'manual' check (source in ('manual', 'text', 'voice', 'image')),
  receipt_path text,
  created_at timestamptz not null default now()
);

create index transactions_user_date_idx on public.transactions (user_id, tx_date desc);

alter table public.transactions enable row level security;

create policy "own rows: select" on public.transactions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own rows: insert" on public.transactions
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own rows: update" on public.transactions
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows: delete" on public.transactions
  for delete to authenticated using (user_id = (select auth.uid()));

-- Totals grouped by month/type/category/unit. security invoker keeps RLS, so it only sums the caller's rows.
-- Aggregating in SQL avoids the API's 1000-row page limit.
create function public.tx_summary(p_start date, p_end date)
returns table (month text, type text, category text, unit text, total numeric, n bigint, qty numeric)
language sql stable security invoker set search_path = ''
as $$
  select to_char(t.tx_date, 'YYYY-MM'), t.type, t.category, t.unit, sum(t.amount), count(*), sum(t.qty)
  from public.transactions t
  where t.tx_date between p_start and p_end
  group by 1, 2, 3, 4
  order by 1, 2, 3;
$$;

-- Receipt photos: private bucket, files live under "<user_id>/...".
insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false);

create policy "own receipts" on storage.objects
  for all to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
