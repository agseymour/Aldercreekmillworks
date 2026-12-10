-- =====================================================================
--  Blomidon Millworks: teacher tools (run once in Supabase > SQL editor, AFTER supabase-secure.sql)
--
--  Adds two things:
--  * Reset a student's PIN from the class dashboard (teacher.html), when a student forgets it.
--    The new PIN is hashed in the teacher's browser exactly like a student's own PIN, so the server
--    only ever stores the hash. Resetting also clears any "too many wrong PINs" lock on that workshop.
--  * Check a class's teacher PIN WITHOUT creating the class, so the in-game teacher test panel can be
--    unlocked with the same PIN the teacher uses for the dashboard.
--
--  Both use the same throttle as the dashboard sign-in: 10 wrong teacher PINs locks the class for 10 minutes.
--  Safe to run more than once. Until it is run, the dashboard's "Reset PIN" and the test panel say so.
-- =====================================================================

-- is this the class's teacher PIN? Never creates a class (unlike acm_teacher_login).
create or replace function acm_teacher_check(p_class text, p_teacher_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c text := upper(btrim(coalesce(p_class, ''))); k text := 'teacher:' || c; h text; wait int;
begin
  if c = '' or p_teacher_hash is null or p_teacher_hash !~ '^h1:[0-9a-f]{64}$' then
    return jsonb_build_object('status', 'bad_request');
  end if;
  wait := acm__locked(k);
  if wait > 0 then return jsonb_build_object('status', 'locked', 'retry_after', wait); end if;
  select teacher_hash into h from acm_classes where class_code = c;
  if not found then return jsonb_build_object('status', 'no_class'); end if;
  if h is distinct from p_teacher_hash then
    perform acm__fail(k);
    return jsonb_build_object('status', 'wrong');
  end if;
  perform acm__ok(k);
  return jsonb_build_object('status', 'ok');
end $$;

-- the teacher sets a new PIN for one student's workshop.
-- p_pin_hash is "h1:" + sha256("acm|CLASS|shop name lower-case|new pin"), made by the dashboard (cloud-sync.js hashPin).
create or replace function acm_teacher_reset_pin(p_class text, p_teacher_hash text, p_shop text, p_pin_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c text := upper(btrim(coalesce(p_class, ''))); s text := btrim(coalesce(p_shop, ''));
        k text := 'teacher:' || c; h text; wait int; n int; real_shop text;
begin
  if c = '' or s = '' or p_pin_hash is null or p_pin_hash !~ '^h1:[0-9a-f]{64}$' then
    return jsonb_build_object('status', 'bad_request');
  end if;
  wait := acm__locked(k);
  if wait > 0 then return jsonb_build_object('status', 'locked', 'retry_after', wait); end if;
  select teacher_hash into h from acm_classes where class_code = c;
  if not found or h is distinct from p_teacher_hash then
    perform acm__fail(k);
    return jsonb_build_object('status', 'wrong');
  end if;

  -- the dashboard shows the name from the save itself; match it exactly, or case-insensitively if that is unambiguous
  select shop_name into real_shop from acm_saves where class_code = c and shop_name = s;
  if not found then
    select count(*), min(shop_name) into n, real_shop from acm_saves where class_code = c and lower(shop_name) = lower(s);
    if n <> 1 then return jsonb_build_object('status', 'not_found'); end if;
  end if;

  update acm_saves set pin = p_pin_hash where class_code = c and shop_name = real_shop;
  -- keep the copy of the PIN hash inside the save in step (cosmetic: the server checks the column above)
  begin
    update acm_saves set save_json = jsonb_set(save_json::jsonb, '{pin}', to_jsonb(p_pin_hash))::text
    where class_code = c and shop_name = real_shop and save_json is not null;
  exception when others then null;
  end;
  perform acm__ok('save:' || c || '|' || lower(real_shop));   -- lift any wrong-PIN lock on the workshop
  return jsonb_build_object('status', 'ok', 'shop_name', real_shop);
end $$;

revoke all on function acm_teacher_check(text, text), acm_teacher_reset_pin(text, text, text, text) from public;
grant execute on function acm_teacher_check(text, text), acm_teacher_reset_pin(text, text, text, text) to anon, authenticated;
