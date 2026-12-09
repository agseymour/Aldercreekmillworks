// Recording rig: loads the game offline, records CDP screencast frames, builds 30fps mp4 with ffmpeg.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const OUT = process.env.OUT || path.resolve(__dirname, '..');
const W = 1920, H = 1080;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launch(storage) {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, storageState: storage && fs.existsSync(storage) ? storage : undefined });
  // never touch the real class database
  await ctx.route(/supabase\.co/, (r) => r.abort());
  await ctx.addInitScript({ path: __dirname + '/bot.js' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERR', e.message));
  await page.goto('file://' + path.resolve(__dirname, '../../index.html'));
  await page.waitForTimeout(2500);
  return { browser, ctx, page };
}

async function login(page, name = 'Bluenose Joinery', look = {}) {
  await page.fill('#input-shop-name', name);
  await page.fill('#input-pin', '4321');
  await page.fill('#input-class-code', 'TRAILER');
  for (const [id, v] of Object.entries(look)) await page.selectOption(id, v).catch(() => {});
  for (let i = 0; i < 3; i++) {
    if (await page.isHidden('#creator-modal')) break;
    await page.click('#btn-start-new').catch(() => {});
    await page.waitForTimeout(1500);
  }
  await page.waitForTimeout(1000);
  await clean(page);
}

// skip the intake quiz, close the bulletin/toasts so the frame is clean
async function clean(page) {
  await page.evaluate(() => {
    const s = ACM.Game.state; s.assess = s.assess || {}; if (!s.assess.pre) s.assess.pre = { day: 1, ans: {} };
    const ov = document.getElementById('assess-ov'); if (ov) ov.remove();
    const b = document.getElementById('bulletin'); if (b) b.remove();
    document.querySelectorAll('.toast, #toast-container > *').forEach((e) => e.remove());
    if (!document.getElementById('trailer-css')) { const st = document.createElement('style'); st.id = 'trailer-css'; st.textContent = '#dpad-controls{display:none!important}' + (window.__ZOOM ? '#modal-box{zoom:' + window.__ZOOM + '}' : ''); document.head.appendChild(st); }
    document.body.classList.add('fs'); window.dispatchEvent(new Event('resize'));
    if (ACM.World.clearKeys) ACM.World.clearKeys();
  });
}

// Record `secs` seconds while running `act`. Writes OUT/<dir>/<name>.mp4 (1080p), and with opts.closeup
// (a CSS selector, sampled opts.closeAt seconds in) also OUT/<dir>/closeups/<name>-closeup.mp4 cropped from the 4K source.
async function record(page, dir, name, secs, act, opts = {}) {
  const DSF = 1;
  const cdp = await page.context().newCDPSession(page);
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'frames-'));
  const frames = [];
  cdp.on('Page.screencastFrame', (f) => {
    const fn = path.join(tmp, `f${String(frames.length).padStart(5, '0')}.jpg`);
    frames.push({ t: f.metadata.timestamp, fn });
    fs.writeFileSync(fn, Buffer.from(f.data, 'base64'));
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  const t0 = Date.now();
  let rect = null, frect = null;
  const runner = (async () => { try { if (act) await act(); } catch (e) { console.log('act error', name, e.message); } })();
  while (Date.now() - t0 < secs * 1000) {
    if (opts.closeup && !rect && Date.now() - t0 > (opts.closeAt || 1.5) * 1000) {
      rect = await page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, opts.closeup).catch(() => null);
    }
    if (opts.fill && !frect && Date.now() - t0 > 500) {
      frect = await page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, opts.fill).catch(() => null);
    }
    await sleep(50);
  }
  await cdp.send('Page.stopScreencast');
  await runner.catch(() => {});
  await cdp.detach().catch(() => {});
  if (frames.length < 2) { console.log('no frames for', name); return; }
  const start = frames[0].t, end = start + secs;
  let list = '';
  frames.forEach((f, i) => {
    const next = i + 1 < frames.length ? frames[i + 1].t : Math.max(end, f.t + 0.034);
    list += `file '${f.fn}'\nduration ${Math.max(0.001, next - f.t).toFixed(4)}\n`;
  });
  list += `file '${frames[frames.length - 1].fn}'\n`;
  fs.writeFileSync(path.join(tmp, 'list.txt'), list);
  const d = path.join(OUT, dir); fs.mkdirSync(d, { recursive: true });
  const enc = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
  const mp4 = path.join(d, name + '.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'),
    '-vf', `fps=30,scale=${W}:${H}:flags=lanczos`, '-t', String(secs), ...enc, mp4]);
  if (rect && opts.closeup) {
    // pad the box a little, grow it to 16:9, keep it inside the frame
    const FW = 1920, FH = 1080, pad = opts.pad == null ? 16 : opts.pad;
    let x = rect.x - pad, y = rect.y - pad, w = rect.w + pad * 2, h = rect.h + pad * 2;
    if (w / h > 16 / 9) { const nh = w * 9 / 16; y -= (nh - h) / 2; h = nh; } else { const nw = h * 16 / 9; x -= (nw - w) / 2; w = nw; }
    if (w > FW) { w = FW; h = FH; }
    x = Math.max(0, Math.min(FW - w, x)); y = Math.max(0, Math.min(FH - h, y));
    const c = [w, h, x, y].map((v) => Math.round(v * DSF / 2) * 2);
    const cd = path.join(d, 'closeups'); fs.mkdirSync(cd, { recursive: true });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'),
      '-vf', `fps=30,crop=${c[0]}:${c[1]}:${c[2]}:${c[3]},scale=${W}:${H}:flags=lanczos`, '-t', String(secs), ...enc, path.join(cd, name + '-closeup.mp4')]);
  }
  if (frect) {
    // full-bleed 16:9 crop of the game view itself (no HUD), centred
    // stay clear of the clock (top left), the minimap (top right) and the energy bar (right edge)
    const x0 = frect.x + 270, x1 = frect.x + frect.w - 330;
    const w = x1 - x0, h = Math.min(frect.h, w * 9 / 16), x = x0, y = frect.y + (frect.h - h) / 2 + 20;
    const c = [w, h, x, y].map((v) => Math.round(v * DSF / 2) * 2);
    const cd = path.join(d, 'clean'); fs.mkdirSync(cd, { recursive: true });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'),
      '-vf', `fps=30,crop=${c[0]}:${c[1]}:${c[2]}:${c[3]},scale=${W}:${H}:flags=lanczos`, '-t', String(secs), ...enc, path.join(cd, name + '-clean.mp4')]);
    const mid2 = frames[Math.floor(frames.length * (opts.stillAt == null ? 0.5 : opts.stillAt))];
    const sd2 = path.join(OUT, 'stills', 'clean'); fs.mkdirSync(sd2, { recursive: true });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mid2.fn, '-vf', `crop=${c[0]}:${c[1]}:${c[2]}:${c[3]}`, path.join(sd2, name + '-clean.png')]);
  }
  // a still from the middle of the clip
  const sd = path.join(OUT, 'stills'); fs.mkdirSync(sd, { recursive: true });
  const mid = frames[Math.floor(frames.length * (opts.stillAt == null ? 0.5 : opts.stillAt))];
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mid.fn, path.join(sd, name + '.png')]);
  if (!process.env.KEEP) fs.rmSync(tmp, { recursive: true, force: true }); else console.log('kept', tmp);
  console.log('clip', mp4, frames.length, 'frames', rect ? '+closeup' : '');
}

async function still(page, name, clip) {
  const d = path.join(OUT, 'stills', 'extra'); fs.mkdirSync(d, { recursive: true });
  await page.screenshot({ path: path.join(d, name + '.png'), clip });
  console.log('still', name);
}

// hold a key for ms
async function hold(page, key, ms) { await page.keyboard.down(key); await sleep(ms); await page.keyboard.up(key); }

async function walk(page, tx, ty, maxMs = 20000) {
  const ok = await page.evaluate(([x, y]) => ACM.World.debug.walkTo(x, y), [tx, ty]);
  if (!ok) { console.log('no path to', tx, ty); return false; }
  const t0 = Date.now();
  await sleep(150);
  while (Date.now() - t0 < maxMs) {
    const busy = await page.evaluate(() => { const p = ACM.World.debug.player; return !!(p.path && p.path.length) || !!p.dest; });
    if (!busy) break;
    await sleep(100);
  }
  return true;
}
const shot = (page, n) => page.screenshot({ path: require('os').tmpdir() + '/x-' + n + '.png' });
module.exports = { walk, shot, clean, launch, login, record, still, hold, sleep, OUT, W, H };
