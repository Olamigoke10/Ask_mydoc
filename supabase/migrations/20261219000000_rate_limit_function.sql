-- Atomically count one request for (ip, action) in the current hour.
-- Returns true if the request is allowed (count is within p_limit).
create or replace function increment_rate_limit(p_ip text, p_action text, p_limit int)
returns boolean
language plpgsql
as $$
declare
  v_window timestamptz := date_trunc('hour', now());
  v_count int;
begin
  insert into rate_limits (ip, action, window_start, count)
  values (p_ip, p_action, v_window, 1)
  on conflict (ip, action, window_start)
  do update set count = rate_limits.count + 1
  returning count into v_count;

  -- Keep the table small: drop windows older than a day.
  delete from rate_limits where window_start < now() - interval '1 day';

  return v_count <= p_limit;
end;
$$;

-- Server (service role) only. Not callable with the public anon key.
revoke execute on function increment_rate_limit(text, text, int) from public, anon, authenticated;
