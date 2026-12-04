-- =====================================================================
--  Blomidon Millworks: class codes must be set up first (run once in Supabase > SQL editor,
--  AFTER supabase-secure.sql)
--
--  What this does
--  * Students can only start a NEW workshop with a class code a teacher has already opened on the
--    class dashboard (teacher.html). A mistyped or made-up class code is refused at sign-in.
--  * The database enforces it too: a new save can't be stored under a class code that doesn't exist.
--  * Workshops that already exist keep working, whatever their class code, so nobody loses progress.
--
--  Safe to run more than once.
-- =====================================================================

-- does this class code exist? Public (the start screen asks before it creates a workshop). Says nothing else.
create or replace function acm_class_exists(p_class text) returns jsonb
language sql security definer set search_path = public as $$
  select jsonb_build_object('exists', exists (
    select 1 from acm_classes where class_code = upper(btrim(coalesce(p_class, '')))))
$$;

revoke all on function acm_class_exists(text) from public;
grant execute on function acm_class_exists(text) to anon, authenticated;

-- a brand-new save needs a class that a teacher has opened. Updates to existing saves are untouched.
create or replace function acm__class_required() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from acm_classes where class_code = new.class_code) then
    raise exception 'Unknown class code %: a teacher must open it on the class dashboard first.', new.class_code
      using errcode = 'P0001';
  end if;
  return new;
end $$;

revoke all on function acm__class_required() from public, anon, authenticated;

drop trigger if exists acm_saves_class_required on acm_saves;
create trigger acm_saves_class_required before insert on acm_saves
  for each row execute function acm__class_required();
