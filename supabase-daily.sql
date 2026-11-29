-- =====================================================================
--  Blomidon Millworks: daily-care add-on (run once in Supabase > SQL editor, AFTER supabase-secure.sql)
--
--  Adds two things the daily chores need:
--  * the server's clock, so a student can't skip ahead by changing their computer's date
--  * a list of class days off (holidays, storm days, PD days) that the teacher sets on the dashboard.
--    Weekends are always days off. Nothing in the game decays on a day off.
--
--  Safe to run more than once. Until it is run, the game uses the computer's clock and treats only
--  weekends as days off.
-- =====================================================================

alter table acm_classes add column if not exists off_days text not null default '';

-- the server time (ms since 1970) and the class's days off, for the game at sign-in. Public, like the leaderboard.
create or replace function acm_class_info(p_class text) returns jsonb
language sql security definer set search_path = public as $$
  select jsonb_build_object(
    'now', floor(extract(epoch from clock_timestamp()) * 1000),
    'off', coalesce((select off_days from acm_classes where class_code = upper(btrim(coalesce(p_class, '')))), ''))
$$;

-- the teacher saves the days off: a comma-separated list of YYYY-MM-DD dates
create or replace function acm_class_set_off(p_class text, p_teacher_hash text, p_off text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c text := upper(btrim(coalesce(p_class, ''))); k text := 'teacher:' || c; h text; wait int; clean text;
begin
  wait := acm__locked(k);
  if wait > 0 then return jsonb_build_object('status', 'locked', 'retry_after', wait); end if;
  select teacher_hash into h from acm_classes where class_code = c;
  if not found or h is distinct from p_teacher_hash then
    perform acm__fail(k);
    return jsonb_build_object('status', 'wrong');
  end if;
  -- keep only well-formed dates, at most 400 of them
  select coalesce(string_agg(d, ',' order by d), '') into clean from (
    select distinct btrim(x) as d from unnest(string_to_array(coalesce(p_off, ''), ',')) as x
    where btrim(x) ~ '^\d{4}-\d{2}-\d{2}$' limit 400) q;
  update acm_classes set off_days = clean where class_code = c;
  return jsonb_build_object('status', 'ok', 'off', clean);
end $$;

revoke all on function acm_class_info(text), acm_class_set_off(text, text, text) from public;
grant execute on function acm_class_info(text), acm_class_set_off(text, text, text) to anon, authenticated;
