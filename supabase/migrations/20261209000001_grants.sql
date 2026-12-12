-- New Supabase projects no longer auto-grant table access to API roles; RLS still limits rows to the owner.
grant select, insert, update, delete on table public.transactions to authenticated;

revoke execute on function public.tx_summary(date, date) from public, anon;
grant execute on function public.tx_summary(date, date) to authenticated;
