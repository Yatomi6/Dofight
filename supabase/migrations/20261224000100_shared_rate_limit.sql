begin;

create table if not exists public.rate_limit_buckets (
  key text primary key,
  count integer not null check (count >= 0),
  reset_at timestamptz not null
);
alter table public.rate_limit_buckets enable row level security;
revoke all on public.rate_limit_buckets from public, anon, authenticated;

create or replace function public.consume_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns table (allowed boolean, retry_after integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_count integer;
  v_reset timestamptz;
begin
  if p_key is null or char_length(p_key) = 0 or char_length(p_key) > 200 or p_limit < 1 or p_window_seconds < 1 then
    raise exception 'INVALID_RATE_LIMIT';
  end if;

  insert into public.rate_limit_buckets (key, count, reset_at)
  values (p_key, 1, v_now + make_interval(secs => p_window_seconds))
  on conflict (key) do update
    set count = case when public.rate_limit_buckets.reset_at <= v_now then 1 else public.rate_limit_buckets.count + 1 end,
        reset_at = case when public.rate_limit_buckets.reset_at <= v_now then v_now + make_interval(secs => p_window_seconds) else public.rate_limit_buckets.reset_at end
  returning public.rate_limit_buckets.count, public.rate_limit_buckets.reset_at into v_count, v_reset;

  if v_count > p_limit then
    return query select false, greatest(1, ceil(extract(epoch from (v_reset - v_now)))::integer);
  else
    return query select true, 0;
  end if;

  if random() < 0.01 then
    delete from public.rate_limit_buckets where reset_at < v_now - interval '1 day';
  end if;
end;
$$;
revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to anon, authenticated;

commit;
