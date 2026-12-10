window.ACM = window.ACM || {};

ACM.CloudSync = (function () {
  // PASTE YOUR SUPABASE PROJECT URL & ANON PUBLIC KEY BELOW:
  const RAW_SUPABASE_URL = "https://zifhqglitwbqfsomdndv.supabase.co"; // e.g., "https://abcdefghijklm.supabase.co"
  const RAW_SUPABASE_ANON_KEY = "sb_publishable_ZnYAXhon3E0dDpH3BM7wQQ_W1BVBHbb"; // e.g., "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."

  const SUPABASE_URL = RAW_SUPABASE_URL.trim().replace(/\/+$/, "");
  const SUPABASE_ANON_KEY = RAW_SUPABASE_ANON_KEY.trim();
  const LOCAL_PREFIX = "acm_save_v1_";

  // Real Supabase keys are either a legacy JWT ("eyJ...") or a publishable key ("sb_publishable_...").
  // Anything else (e.g. the project ref pasted by mistake) can only ever produce HTTP 401, so treat it as "not set up".
  const KEY_LOOKS_VALID = /^(eyJ|sb_publishable_)/.test(SUPABASE_ANON_KEY);
  if (SUPABASE_ANON_KEY && !KEY_LOOKS_VALID) {
    console.warn(
      "[CloudSync] RAW_SUPABASE_ANON_KEY doesn't look like a Supabase key (expected 'eyJ...' or 'sb_publishable_...'). " +
        "Cloud sync is disabled; saves stay on this device. Copy the key from Supabase > Project Settings > API."
    );
  }

  // Workshops this browser has confirmed against the server (loaded them, or created them).
  // Used so a blank/offline game can never silently overwrite an existing cloud save.
  const confirmedRemote = new Set();

  // ---- PIN hashing (tiny sync SHA-256, so it also works from file:// where crypto.subtle is missing) ----
  function sha256(str) {
    const K = [], H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    for (let i = 2, n = 0; n < 64; i++) { let p = true; for (let j = 2; j * j <= i; j++) if (i % j === 0) { p = false; break; } if (p) K[n++] = (Math.pow(i, 1 / 3) * 4294967296) | 0; }
    const b = unescape(encodeURIComponent(str)); const l = b.length * 8; const w = [];
    for (let i = 0; i < b.length; i++) w[i >> 2] = (w[i >> 2] || 0) | (b.charCodeAt(i) << (24 - (i % 4) * 8));
    w[l >> 5] = (w[l >> 5] || 0) | (0x80 << (24 - (l % 32))); w[(((l + 64) >> 9) << 4) + 15] = l;
    const rr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let i = 0; i < w.length; i += 16) {
      const a = w.slice(i, i + 16).map((x) => x | 0), t = H.slice(); const m = [];
      for (let j = 0; j < 64; j++) {
        if (j < 16) m[j] = a[j] | 0; else { const s0 = rr(m[j - 15], 7) ^ rr(m[j - 15], 18) ^ (m[j - 15] >>> 3), s1 = rr(m[j - 2], 17) ^ rr(m[j - 2], 19) ^ (m[j - 2] >>> 10); m[j] = (m[j - 16] + s0 + m[j - 7] + s1) | 0; }
        const S1 = rr(t[4], 6) ^ rr(t[4], 11) ^ rr(t[4], 25), ch = (t[4] & t[5]) ^ (~t[4] & t[6]), t1 = (t[7] + S1 + ch + K[j] + m[j]) | 0;
        const S0 = rr(t[0], 2) ^ rr(t[0], 13) ^ rr(t[0], 22), mj = (t[0] & t[1]) ^ (t[0] & t[2]) ^ (t[1] & t[2]), t2 = (S0 + mj) | 0;
        t.pop(); t.unshift((t1 + t2) | 0); t[4] = (t[4] + t1) | 0;
      }
      for (let j = 0; j < 8; j++) H[j] = (H[j] + t[j]) | 0;
    }
    return H.map((x) => ("00000000" + (x >>> 0).toString(16)).slice(-8)).join("");
  }
  const HASH_TAG = "h1:";
  function hashPin(pin, classCode, shopName) {
    return HASH_TAG + sha256(`acm|${String(classCode).toUpperCase().trim()}|${String(shopName).trim().toLowerCase()}|${String(pin).trim()}`);
  }
  // true when `stored` (hashed, or an old plaintext PIN) matches the PIN the student typed
  function pinMatches(stored, pin, classCode, shopName) {
    if (!stored) return true;
    return stored.startsWith(HASH_TAG) ? stored === hashPin(pin, classCode, shopName) : stored === String(pin).trim();
  }
  // copy of the save that is safe to store: PIN replaced by its hash
  function sanitized(state) {
    const c = Object.assign({}, state);
    c.pin = pinHashOf(state);
    delete c._pinHash;
    return c;
  }
  // a session resumed with "keep me signed in" only knows the PIN's hash, never the PIN itself
  function pinHashOf(state) {
    if (state._pinHash) return state._pinHash;
    return state.pin ? hashPin(state.pin, state.classCode, state.shopName) : "";
  }

  function isConfigured() {
    return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && KEY_LOOKS_VALID);
  }

function headers(extra = {}) {
    const base = {
      apikey: SUPABASE_ANON_KEY,
      "Content-Type": "application/json"
    };
    // Only include Authorization Bearer if using a legacy JWT key ("eyJ...")
    if (SUPABASE_ANON_KEY.startsWith("eyJ")) {
      base.Authorization = `Bearer ${SUPABASE_ANON_KEY}`;
    }
    return Object.assign(base, extra);
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = 4000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  // every save is stamped, so at sign-in the newer of the cloud and on-device copies wins
  function saveLocal(state, stamp, keepPos) {
    state.savedAt = stamp || Date.now();
    // remember where the player is standing, so signing in again puts them back there
    // (not while signing in: the world still holds the start spot, not the save's)
    if (!keepPos && state.shopName && ACM.World && ACM.World.getSavePos) { try { state.pos = ACM.World.getSavePos(); } catch (e) {} }
    try {
      const key = `${LOCAL_PREFIX}${state.classCode}_${state.shopName}`.toLowerCase();
      localStorage.setItem(key, JSON.stringify(sanitized(state)));
    } catch (e) {}
  }

  function loadLocal(classCode, shopName) {
    try {
      const key = `${LOCAL_PREFIX}${classCode}_${shopName}`.toLowerCase();
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  // ---- Server calls ----
  // Once supabase-secure.sql has been run, the tables are locked and everything goes through these
  // functions, which check PINs on the server. Until then the functions don't exist (HTTP 404) and we
  // fall back to the old direct table access so the game keeps working.
  let useRpc = true;
  async function rpc(name, args, timeoutMs) {
    const res = await fetchWithTimeout(`${SUPABASE_URL}/rest/v1/rpc/${name}`, { method: "POST", headers: headers(), body: JSON.stringify(args) }, timeoutMs);
    if (res.status === 404) {
      const t = await res.text().catch(() => "");
      if (/PGRST202|Could not find the function/i.test(t)) {
        useRpc = false;
        console.warn("[CloudSync] Secure save functions not installed yet. Run supabase-secure.sql in Supabase to lock down saves.");
        return { missing: true };
      }
    }
    if (!res.ok) return { httpError: res.status };
    return { data: await res.json() };
  }
  const lockedMsg = (d) => `Too many wrong PINs. Try again in ${Math.max(1, Math.ceil((d.retry_after || 600) / 60))} minute(s).`;

  async function saveToCloud(state) {
    saveLocal(state);   // stamps state.savedAt; the cloud copy below carries the same stamp
    if (!isConfigured()) {
      return { ok: true, mode: "local" };
    }

    const classCode = String(state.classCode || "PRODTECH11").toUpperCase().trim();
    const shopName = String(state.shopName || "Blomidon Shop").trim();
    const pin = String(state.pin || "0000").trim();
    const key = `${classCode}|${shopName}`;

    if (useRpc) {
      try {
        const r = await rpc("acm_save", {
          p_class: classCode, p_shop: shopName, p_pin: state._pinHash ? "" : pin, p_pin_hash: state._pinHash || hashPin(pin, classCode, shopName),
          p_stars: Number(state.stars.toFixed(2)), p_cash: Math.round(state.cash), p_act: Number(state.currentAct) || 1,
          p_title: state.legacyTitle || "Apprentice Woodworker", p_save: JSON.stringify(sanitized(state)),
          p_create_only: !confirmedRemote.has(key)
        }, 8000);
        if (!r.missing) {
          if (r.httpError) return { ok: false, mode: "local", error: `Cloud sync returned HTTP ${r.httpError}` };
          const st = r.data && r.data.status;
          if (st === "ok") { confirmedRemote.add(key); return { ok: true, mode: "cloud" }; }
          if (st === "wrong_pin") return { ok: false, error: "That Workshop Name is already taken with a different 4-digit PIN." };
          if (st === "exists") return { ok: false, mode: "local", error: "A cloud save already exists for this workshop. Reload the page and sign in again to resume it instead of overwriting it." };
          if (st === "locked") return { ok: false, mode: "local", error: lockedMsg(r.data) };
          if (st === "too_large") return { ok: false, mode: "local", error: "Save is too large for the cloud" };
          return { ok: false, mode: "local", error: "Cloud refused the save (" + st + ")" };
        }
      } catch (err) {
        return { ok: true, mode: "local", warning: err.message };
      }
    }
    return legacySave(state, classCode, shopName, pin);
  }

  // Old direct-table path (only used until supabase-secure.sql is run).
  async function legacySave(state, classCode, shopName, pin) {
    try {
      const checkUrl = `${SUPABASE_URL}/rest/v1/acm_saves?class_code=eq.${encodeURIComponent(classCode)}&shop_name=eq.${encodeURIComponent(shopName)}&select=pin`;
      const checkRes = await fetchWithTimeout(checkUrl, { headers: headers() });
      if (!checkRes.ok) {
        // Can't verify what's on the server, so don't risk overwriting it. The local copy is already saved.
        return { ok: true, mode: "local", warning: `Couldn't verify cloud save (HTTP ${checkRes.status})` };
      }
      const existingRows = await checkRes.json();
      if (existingRows.length > 0) {
        if (state._pinHash ? existingRows[0].pin !== state._pinHash : !pinMatches(existingRows[0].pin, pin, classCode, shopName)) {
          return { ok: false, error: "That Workshop Name is already taken with a different 4-digit PIN." };
        }
        if (!confirmedRemote.has(`${classCode}|${shopName}`)) {
          return {
            ok: false,
            mode: "local",
            error: "A cloud save already exists for this workshop. Reload the page and sign in again to resume it instead of overwriting it."
          };
        }
      }

      const row = {
        class_code: classCode,
        shop_name: shopName,
        pin: state._pinHash || hashPin(pin, classCode, shopName),
        stars: Number(state.stars.toFixed(2)),
        cash: Math.round(state.cash),
        act: Number(state.currentAct) || 1,
        legacy_title: state.legacyTitle || "Apprentice Woodworker",
        save_json: JSON.stringify(sanitized(state)),
        updated_at: new Date().toISOString()
      };

      const upsertUrl = `${SUPABASE_URL}/rest/v1/acm_saves?on_conflict=class_code,shop_name`;
      const res = await fetchWithTimeout(upsertUrl, {
        method: "POST",
        headers: headers({ Prefer: "resolution=merge-duplicates" }),
        body: JSON.stringify(row)
      });

      if (!res.ok) {
        return { ok: false, mode: "local", error: `Cloud sync returned HTTP ${res.status}` };
      }
      confirmedRemote.add(`${classCode}|${shopName}`);
      return { ok: true, mode: "cloud" };
    } catch (err) {
      return { ok: true, mode: "local", warning: err.message };
    }
  }

  // pinHash: optional stored hash from "keep me signed in", used instead of the typed PIN.
  async function loadFromCloud(classCode, shopName, pin, pinHash) {
    const cleanCode = String(classCode || "").toUpperCase().trim();
    const cleanName = String(shopName || "").trim();
    const cleanPin = String(pin || "").trim();
    const hash = pinHash || hashPin(cleanPin, cleanCode, cleanName);
    const local = loadLocal(cleanCode, cleanName);
    const wrongPin = { error: "Incorrect 4-digit PIN for that existing Workshop Name." };
    let reachable = !isConfigured(); // local-only mode has nothing to be "unreachable"

    const localOk = !!local && (pinHash ? (!local.pin || local.pin === pinHash) : pinMatches(local.pin, cleanPin, cleanCode, cleanName));
    const accept = (parsed) => {
      // The tab may have closed before the last cloud save finished: if this device has a newer copy, resume that.
      const newerLocal = localOk && (Number(local.savedAt) || 0) > (Number(parsed.savedAt) || 0);
      const pick = newerLocal ? local : parsed;
      pick.pin = cleanPin;
      if (pinHash) pick._pinHash = pinHash;
      saveLocal(pick, pick.savedAt, true);
      confirmedRemote.add(`${cleanCode}|${cleanName}`);
      return { state: pick, newerLocal };
    };

    if (isConfigured()) {
      try {
        let handled = false;
        if (useRpc) {
          const r = await rpc("acm_load", { p_class: cleanCode, p_shop: cleanName, p_pin: pinHash ? "" : cleanPin, p_pin_hash: hash });
          if (!r.missing) {
            handled = true;
            if (r.data) {
              reachable = true;
              const st = r.data.status;
              if (st === "wrong_pin") return wrongPin;
              if (st === "locked") return { error: lockedMsg(r.data) };
              if (st === "ok") return accept(JSON.parse(r.data.save_json));
            }
          }
        }
        if (!handled) {
          const url = `${SUPABASE_URL}/rest/v1/acm_saves?class_code=eq.${encodeURIComponent(cleanCode)}&shop_name=eq.${encodeURIComponent(cleanName)}&select=pin,save_json`;
          const res = await fetchWithTimeout(url, { headers: headers() });
          if (res.ok) {
            reachable = true;
            const rows = await res.json();
            if (rows.length > 0) {
              const stored = rows[0].pin;
              if (pinHash ? stored !== pinHash : !pinMatches(stored, cleanPin, cleanCode, cleanName)) return wrongPin;
              return accept(JSON.parse(rows[0].save_json));
            }
          }
        }
      } catch (err) {
        // Fall back to local cache if network times out
      }
    }

    if (local) {
      // A save exists on this device: only hand it over with the right PIN.
      // (Previously a wrong PIN returned "no save", which started a blank game that overwrote the real local save.)
      const ok = pinHash ? (!local.pin || local.pin === pinHash) : pinMatches(local.pin, cleanPin, cleanCode, cleanName);
      if (ok) { local.pin = cleanPin; if (pinHash) local._pinHash = pinHash; return { state: local }; }
      return wrongPin;
    }
    return { state: null, unreachable: !reachable };
  }

  async function fetchLeaderboard(classCode) {
    const cleanCode = String(classCode || "").toUpperCase().trim();

    if (!isConfigured()) {
      const rows = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(LOCAL_PREFIX)) {
          try {
            const s = JSON.parse(localStorage.getItem(k));
            if (!cleanCode || s.classCode === cleanCode) {
              rows.push({
                shopName: s.shopName,
                stars: Number(s.stars.toFixed(2)),
                cash: Math.round(s.cash),
                act: s.currentAct,
                legacyTitle: s.legacyTitle || "Woodworker"
              });
            }
          } catch (e) {}
        }
      }
      return rows.sort((a, b) => b.stars - a.stars || b.cash - a.cash);
    }

    const toRow = (r) => ({
      shopName: r.shop_name,
      stars: Number(r.stars) || 1.0,
      cash: Number(r.cash) || 0,
      act: Number(r.act) || 1,
      legacyTitle: r.legacy_title || "Woodworker"
    });
    try {
      if (useRpc) {
        const r = await rpc("acm_leaderboard", { p_class: cleanCode });
        if (!r.missing) return Array.isArray(r.data) ? r.data.map(toRow) : [];
      }
      const filter = cleanCode ? `class_code=eq.${encodeURIComponent(cleanCode)}&` : "";
      const url = `${SUPABASE_URL}/rest/v1/acm_saves?${filter}select=shop_name,stars,cash,act,legacy_title&order=stars.desc,cash.desc`;
      const res = await fetchWithTimeout(url, { headers: headers() });
      if (!res.ok) return [];
      return (await res.json()).map(toRow);
    } catch (err) {
      return [];
    }
  }


  // ---- Teacher access: class records. Teacher PIN is stored hashed in table acm_classes (class_code, teacher_hash). ----
  const teacherHash = (code, pin) => HASH_TAG + sha256(`acm-teacher|${String(code).toUpperCase().trim()}|${String(pin).trim()}`);
  let teacherSession = null;   // {code, hash} after a successful login; needed to read class saves

  function localSaves(classCode) {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LOCAL_PREFIX)) {
        try { const st = JSON.parse(localStorage.getItem(k)); if (!classCode || String(st.classCode).toUpperCase() === classCode) out.push(st); } catch (e) {}
      }
    }
    return out;
  }

  // returns {ok, mode, created?, needSetupCode?, error?}. A new class code is claimed with the PIN given
  // (and, once supabase-secure.sql is installed, the school setup code).
  async function teacherLogin(classCode, pin, setupCode) {
    const code = String(classCode || "").toUpperCase().trim();
    if (!code || String(pin || "").trim().length < 4) return { ok: false, error: "Enter the class code and a teacher PIN (4+ characters)." };
    const h = teacherHash(code, pin);
    if (!isConfigured()) {
      const key = "acm_teacher_" + code;
      let have = null; try { have = localStorage.getItem(key); } catch (e) {}
      if (have) return have === h ? { ok: true, mode: "local" } : { ok: false, error: "Wrong teacher PIN for this class." };
      try { localStorage.setItem(key, h); } catch (e) {}
      return { ok: true, mode: "local", created: true };
    }
    try {
      if (useRpc) {
        const r = await rpc("acm_teacher_login", { p_class: code, p_teacher_hash: h, p_setup_code: String(setupCode || "").trim() || null });
        if (!r.missing) {
          if (r.httpError) return { ok: false, error: `Couldn't reach the class records (HTTP ${r.httpError}).` };
          const st = r.data && r.data.status;
          if (st === "ok" || st === "created") { teacherSession = { code, hash: h }; return { ok: true, mode: "cloud", created: st === "created" }; }
          if (st === "wrong") return { ok: false, error: "Wrong teacher PIN for this class." };
          if (st === "locked") return { ok: false, error: lockedMsg(r.data) };
          if (st === "setup_required") return { ok: false, needSetupCode: true, error: "This class code is new. Enter your school setup code to create it." };
          return { ok: false, error: "Couldn't sign in (" + st + ")." };
        }
      }
      const url = `${SUPABASE_URL}/rest/v1/acm_classes?class_code=eq.${encodeURIComponent(code)}&select=teacher_hash`;
      const res = await fetchWithTimeout(url, { headers: headers() });
      if (!res.ok) return { ok: false, error: `Couldn't reach the class table (HTTP ${res.status}).` };
      const rows = await res.json();
      if (rows.length) {
        if (rows[0].teacher_hash !== h) return { ok: false, error: "Wrong teacher PIN for this class." };
        teacherSession = { code, hash: h };
        return { ok: true, mode: "cloud" };
      }
      const ins = await fetchWithTimeout(`${SUPABASE_URL}/rest/v1/acm_classes`, { method: "POST", headers: headers({ Prefer: "return=minimal" }), body: JSON.stringify({ class_code: code, teacher_hash: h }) });
      if (!ins.ok) return { ok: false, error: `Couldn't create the class (HTTP ${ins.status}).` };
      teacherSession = { code, hash: h };
      return { ok: true, mode: "cloud", created: true };
    } catch (err) {
      return { ok: false, error: "Network problem: " + err.message };
    }
  }

  // full student saves (PIN never selected) for a class; needs a teacherLogin first when the cloud is set up
  async function fetchClassSaves(classCode) {
    const code = String(classCode || "").toUpperCase().trim();
    const local = localSaves(code);
    if (!isConfigured()) return { saves: local, mode: "local" };
    const parse = (r) => { try { const s = JSON.parse(r.save_json); s._updated = r.updated_at; delete s.pin; return s; } catch (e) { return null; } };
    try {
      if (useRpc) {
        if (!teacherSession || teacherSession.code !== code) return { saves: local, mode: "local", warning: "Sign in again to load the class" };
        const r = await rpc("acm_class_saves", { p_class: code, p_teacher_hash: teacherSession.hash }, 15000);
        if (!r.missing) {
          if (r.httpError) return { saves: local, mode: "local", warning: `Cloud returned HTTP ${r.httpError}` };
          if (!r.data || r.data.status !== "ok") return { saves: local, mode: "local", warning: r.data && r.data.status === "locked" ? lockedMsg(r.data) : "Teacher sign-in no longer valid" };
          return { saves: (r.data.saves || []).map(parse).filter(Boolean), mode: "cloud" };
        }
      }
      const url = `${SUPABASE_URL}/rest/v1/acm_saves?class_code=eq.${encodeURIComponent(code)}&select=shop_name,updated_at,save_json&order=shop_name.asc`;
      const res = await fetchWithTimeout(url, { headers: headers() }, 12000);
      if (!res.ok) return { saves: local, mode: "local", warning: `Cloud returned HTTP ${res.status}` };
      const data = await res.json();
      return { saves: data.map(parse).filter(Boolean), mode: "cloud" };
    } catch (err) {
      return { saves: local, mode: "local", warning: err.message };
    }
  }

  /* ---- daily care: the server clock and the class's days off (supabase-daily.sql) ----
     classInfo -> { now: ms on the server's clock or null, off: ["YYYY-MM-DD", ...] }. Never throws. */
  const offKey = (code) => "acm_offdays_" + String(code || "").toUpperCase().trim();
  const splitOff = (txt) => String(txt || "").split(",").map((x) => x.trim()).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x));
  // optional add-on functions: a missing one must NOT switch the saves over to the old table access (as rpc() does)
  async function rpcOptional(name, args, timeoutMs) {
    const res = await fetchWithTimeout(`${SUPABASE_URL}/rest/v1/rpc/${name}`, { method: "POST", headers: headers(), body: JSON.stringify(args) }, timeoutMs);
    if (res.status === 404) return { missing: true };
    if (!res.ok) return { httpError: res.status };
    return { data: await res.json() };
  }
  async function classInfo(classCode) {
    const code = String(classCode || "").toUpperCase().trim();
    let local = []; try { local = splitOff(localStorage.getItem(offKey(code))); } catch (e) {}
    if (!isConfigured() || !useRpc) return { now: null, off: local };
    try {
      const sent = Date.now();
      const r = await rpcOptional("acm_class_info", { p_class: code }, 5000);
      if (r.missing || r.httpError || !r.data) return { now: null, off: local };
      // allow for the time the request took: the server's "now" was about halfway through it
      const now = Number(r.data.now) ? Number(r.data.now) + (Date.now() - sent) / 2 : null;
      const off = splitOff(r.data.off);
      try { localStorage.setItem(offKey(code), off.join(",")); } catch (e) {}
      return { now, off };
    } catch (e) {
      return { now: null, off: local };
    }
  }
  /* has a teacher opened this class code on the dashboard? true / false, or null when it can't be checked
     (no cloud set up, offline, or supabase-classes.sql not run yet). Never throws. */
  async function classExists(classCode) {
    const code = String(classCode || "").toUpperCase().trim();
    if (!code) return false;
    if (!isConfigured()) return null;
    try {
      if (useRpc) {
        const r = await rpcOptional("acm_class_exists", { p_class: code }, 6000);
        if (r.data && typeof r.data.exists === "boolean") return r.data.exists;
        if (r.missing) console.warn("[CloudSync] acm_class_exists is missing: run supabase-classes.sql in Supabase so only real class codes work.");
        return null;
      }
      // the old open tables (before supabase-secure.sql): read the class list directly
      const res = await fetchWithTimeout(`${SUPABASE_URL}/rest/v1/acm_classes?class_code=eq.${encodeURIComponent(code)}&select=class_code`, { headers: headers() }, 6000);
      if (!res.ok) return null;
      return (await res.json()).length > 0;
    } catch (e) {
      return null;
    }
  }

  /* the teacher saves the class's days off (needs teacherLogin first when the cloud is set up) */
  async function setClassOff(classCode, days) {
    const code = String(classCode || "").toUpperCase().trim(), list = splitOff((days || []).join(","));
    try { localStorage.setItem(offKey(code), list.join(",")); } catch (e) {}
    if (!isConfigured()) return { ok: true, mode: "local", off: list };
    if (!useRpc || !teacherSession || teacherSession.code !== code) return { ok: false, error: "Sign in again to save days off." };
    try {
      const r = await rpcOptional("acm_class_set_off", { p_class: code, p_teacher_hash: teacherSession.hash, p_off: list.join(",") });
      if (r.missing) return { ok: false, error: "Run supabase-daily.sql in Supabase first (it adds class days off)." };
      if (r.httpError) return { ok: false, error: `Couldn't save (HTTP ${r.httpError}).` };
      if (!r.data || r.data.status !== "ok") return { ok: false, error: r.data && r.data.status === "locked" ? lockedMsg(r.data) : "Teacher sign-in no longer valid." };
      return { ok: true, mode: "cloud", off: splitOff(r.data.off) };
    } catch (e) {
      return { ok: false, error: "Network problem: " + e.message };
    }
  }

  /* ---- teacher tools (supabase-teacher-tools.sql) ---- */

  /* the teacher gives a student's workshop a new 4-digit PIN (needs teacherLogin first when the cloud is set up).
     The PIN is hashed here exactly like a student's own, so only the hash leaves the browser. */
  async function resetStudentPin(classCode, shopName, newPin) {
    const code = String(classCode || "").toUpperCase().trim(), name = String(shopName || "").trim(), pin = String(newPin || "").trim();
    if (!code || !name) return { ok: false, error: "Pick a student first." };
    if (!/^\d{4}$/.test(pin)) return { ok: false, error: "The new PIN must be exactly 4 numbers." };
    const h = hashPin(pin, code, name);
    if (!isConfigured()) {
      // local-only mode: the save lives in this browser
      const key = `${LOCAL_PREFIX}${code}_${name}`.toLowerCase();
      let st = null; try { st = JSON.parse(localStorage.getItem(key)); } catch (e) {}
      if (!st) return { ok: false, error: "That workshop isn't saved on this computer." };
      st.pin = h; delete st._pinHash;
      try { localStorage.setItem(key, JSON.stringify(st)); } catch (e) { return { ok: false, error: "Couldn't save on this computer." }; }
      return { ok: true, mode: "local" };
    }
    if (!useRpc) return { ok: false, error: "Run supabase-secure.sql and supabase-teacher-tools.sql in Supabase first." };
    if (!teacherSession || teacherSession.code !== code) return { ok: false, error: "Sign in again to reset PINs." };
    try {
      const r = await rpcOptional("acm_teacher_reset_pin", { p_class: code, p_teacher_hash: teacherSession.hash, p_shop: name, p_pin_hash: h }, 8000);
      if (r.missing) return { ok: false, error: "Run supabase-teacher-tools.sql in Supabase first (it adds PIN resets)." };
      if (r.httpError) return { ok: false, error: `Couldn't reset the PIN (HTTP ${r.httpError}).` };
      const st = r.data && r.data.status;
      if (st === "ok") return { ok: true, mode: "cloud" };
      if (st === "not_found") return { ok: false, error: "No cloud save for that workshop name in this class." };
      if (st === "locked") return { ok: false, error: lockedMsg(r.data) };
      if (st === "wrong") return { ok: false, error: "Teacher sign-in no longer valid. Sign in again." };
      return { ok: false, error: "Couldn't reset the PIN (" + st + ")." };
    } catch (e) {
      return { ok: false, error: "Network problem: " + e.message };
    }
  }

  /* is `pin` this class's teacher PIN? Used to unlock the in-game teacher test panel. Never creates a class.
     returns {ok, error?} */
  async function teacherCheck(classCode, pin) {
    const code = String(classCode || "").toUpperCase().trim();
    if (!code || String(pin || "").trim().length < 4) return { ok: false, error: "Enter the class's teacher PIN." };
    const h = teacherHash(code, pin);
    if (!isConfigured()) {
      let have = null; try { have = localStorage.getItem("acm_teacher_" + code); } catch (e) {}
      if (!have) return { ok: false, error: `Open class ${code} on the class dashboard on this computer first.` };
      return have === h ? { ok: true } : { ok: false, error: "Wrong teacher PIN for this class." };
    }
    if (!useRpc) return { ok: false, error: "Run supabase-secure.sql and supabase-teacher-tools.sql in Supabase first." };
    try {
      const r = await rpcOptional("acm_teacher_check", { p_class: code, p_teacher_hash: h }, 6000);
      if (r.missing) return { ok: false, error: "Run supabase-teacher-tools.sql in Supabase first." };
      if (r.httpError) return { ok: false, error: `Couldn't check the PIN (HTTP ${r.httpError}).` };
      const st = r.data && r.data.status;
      if (st === "ok") return { ok: true };
      if (st === "wrong") return { ok: false, error: "Wrong teacher PIN for this class." };
      if (st === "locked") return { ok: false, error: lockedMsg(r.data) };
      if (st === "no_class") return { ok: false, error: `Class ${code} hasn't been opened on the class dashboard.` };
      return { ok: false, error: "Couldn't check the PIN (" + st + ")." };
    } catch (e) {
      return { ok: false, error: "Network problem: " + e.message };
    }
  }

  return {
    resetStudentPin,
    teacherCheck,
    classInfo,
    classExists,
    setClassOff,
    saveLocal,
    hashPin,
    pinHashOf,
    teacherLogin,
    fetchClassSaves,
    saveToCloud,
    loadFromCloud,
    fetchLeaderboard
  };
})();
