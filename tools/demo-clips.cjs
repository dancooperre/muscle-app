// Records the exercise demo clips in public/demos/ from the 3D player (kept outside this repo).
//
//   node tools/demo-clips.cjs <folder with the player's index.html, body-mesh.json and three.min.js> <out folder> <id> [id...]
//
// One clean repetition per lift, on a fixed clock, so a clip loops without a jump and comes out the same every time.
// Needs Playwright with Chromium, and ffmpeg.
const { chromium } = require('playwright')
const { execFileSync } = require('child_process')
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path')

const SIZE = +process.env.SIZE || 640, FPS = 24
const STILLS = process.env.STILLS ? +process.env.STILLS : 0 // only this many frames, as a quick look
const [src, out, ...ids] = process.argv.slice(2)

/** Side view for squats, hinges, rows and presses, where the bar path matters. Others from the front at an angle. */
const SIDE = /squat|deadlift|good-morning|rack-pull|row$|barbell-row|bench-press|dumbbell-press|floor-press|skull|hip-thrust|push-up|clean|snatch|pull-through|kickback|running|walk|cycling|machine$|swing|dip|lunge|step-up|plank|crunch|dead-bug|ab-wheel|nordic|straight-arm/
/** Angles where the working muscle would be hidden otherwise. */
const VIEW = { 'mountain-climber': 80, 'wide-push-up': 35, 't-bar-row': 130, 'pendlay-row': 140, 'underhand-barbell-row': 135, 'wide-grip-cable-row': 140, 'stiff-leg-deadlift': 130, 'step-up': -40, 'clean-and-jerk': -35, 'concentration-curl': 8, 'dead-bug': -90, 'reverse-pec-deck': 160, 'incline-push-up': 50, 'band-pull-apart': -150, ...JSON.parse(process.env.VIEW || '{}') }

/** The quick ab moves and the stretches, by angle. The camera is a bit closer for these (`abm` in the player). */
for (const [deg, list] of [
  [72, 'knee-plank high-plank bird-dog superman plank-leg-lift dolphin-push-up bear-hold bear-rock bear-shoulder-tap walkout plank-up-down spider-plank plank-arm-leg swimmers superman-rock'],
  [95, 'heel-tap knee-press-hold curl-up lean-back-hold toe-touch-crunch reverse-plank hollow-hold single-leg-v-up flutter-kick hollow-rock v-up knee-in-crunch lying-march marching-bridge one-leg-bridge single-leg-stretch double-leg-stretch scissor-stretch straight-leg-lower rolling-ball tuck-up v-sit bridge-walkout far-one-leg-bridge reverse-plank-lift leg-raise'],
  [70, 'side-crunch side-plank-dip side-v-up side-plank-crunch side-plank'],
  [58, 'plank-shoulder-tap plank-jack plank-step plank-hip-dip plank-walk cross-climber t-plank'],
  [115, 'x-up windshield-wiper'],
  [35, 'standing-bicycle standing-side-crunch standing-dead-bug standing-knee-press standing-reach-crunch'],
  [12, 'sumo-side-bend'],
  // stretches and recovery moves
  [20, 'arm-circles torso-twist wrist-circles st-shoulder'],
  [-28, 'st-biceps'],
  [150, 'band-pull-apart-free st-triceps'],
  [35, 'hip-circles st-glutes butterfly'],
  [75, 'leg-swings cat-cow st-lats st-quads st-hamstrings st-core childs-pose belly roll-upper-back roll-glutes roll-quads roll-hamstrings roll-calves'],
  [100, 'ankle-rocks st-calves'],
  [-32, 'st-chest'],
  [-70, 'hip-flexor'],
]) for (const id of list.split(' ')) VIEW[id] ??= deg

/** Moves that walk or push on through the scene: one repetition, and the camera goes along at the same even pace, so it loops. `wide` is the width of the picture in meters, `high` and `ahead` move its middle up and forward. */
const ALONG = { 'farmer-s-carry': { wide: 2.4, high: .78, ahead: 0 }, 'sled-push': { wide: 2.9, high: -.35, ahead: .55 } }
/** Moves that travel through the scene: from `lead` seconds before the step that is `before` ahead of the first repetition, `reps` of them, with a camera that goes along. */
const WHOLE = { 'swimming-freestyle': { before: 2, lead: .7, reps: 3, wide: 2.8, yaw: 70, up: .3 } }

const PATCH = [
  ['requestAnimationFrame(frame)}\npick(cur)', 'if(!window.__skip)R.render(S,C)}\npick(cur)'],
  ['R.render(S,C);if(!window.__skip)', 'if(!window.__skip)'],
  ['requestAnimationFrame(frame);\n}\n</script>', `
window.__set=t=>{T=t};window.__clock=c=>{clock=c};window.__step=ms=>{last=0;frame(ms)};window.__canvas=R.domElement;window.__R=R;
window.__segs=id=>A[id].segs.map(s=>({t0:s.t0,d:s.d,work:!!s.work,rep:s.rep}));
window.__yaw=(id,side)=>{const y=A[id].yaw||{};return side?Math.sign(y.s??80)*Math.min(66,Math.abs(y.s??80)):(y.q??38)};
}
</script>`],
  ['Math.sin(clock*2*Math.PI/3.6)', 'Math.sin(clock*2*Math.PI/(window.__loop||3.6))'],
  ['s.work?.2+.8*Math.min(1,(s.rep-1+u)/s.reps)', 's.work?.9'],
  ['const lt=s.t0+u*s.d;k.p=', 'const lt=0;k.p='],
]

async function main() {
  let html = fs.readFileSync(path.join(src, 'index.html'), 'utf8').replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[^"]*/, 'three.min.js')
  for (const [a, b] of PATCH) { if (!html.includes(a)) throw new Error('The player changed, cannot find: ' + a); html = html.replace(a, () => b) }
  const srv = http.createServer((q, r) => {
    const f = q.url.split('?')[0].slice(1)
    if (!f || f === 'index.html') { r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(html) }
    const p = path.join(src, path.basename(f)); fs.existsSync(p) ? r.end(fs.readFileSync(p)) : (r.statusCode = 404, r.end())
  }).listen(0)
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await b.newPage({ viewport: { width: 900, height: 1200 } })
  p.on('pageerror', (e) => console.log('PAGE', e.message))
  await p.goto(`http://localhost:${srv.address().port}/`)
  await p.waitForFunction(() => window.__int?.body, null, { timeout: 60000 })
  await p.evaluate((n) => { const v = window.__canvas.parentElement; v.style.cssText += `;width:${n}px;height:${n}px;max-height:none;aspect-ratio:auto`; window.__R.setPixelRatio(1) }, SIZE)
  await p.waitForTimeout(500)
  fs.mkdirSync(out, { recursive: true })
  for (const id of ids) {
    const t0 = Date.now()
    const info = await p.evaluate(({ id, side, yaw, whole, along }) => {
      window.__follow = null
      const reps = window.__segs(id).filter((s) => s.work)
      // the second of three reps starts and ends in the same pose
      const seg = reps.length > 2 ? reps[1] : reps[0]
      if (whole) {
        const all = window.__segs(id), I = window.__int, work = all.filter((x) => x.work), first = { t0: all[all.indexOf(work[0]) - whole.before].t0 - whole.lead }, last = work[whole.reps - 1], end = last.t0 + last.d
        window.__loop = 3.6; window.__camOv = null; window.__seek(id, first.t0, 's', false); window.__skip = true
        // where the middle of the body is over time, smoothed, so the camera glides along
        const N = 200, v = new window.THREE.Vector3(), at = []
        for (let i = 0; i <= N; i++) { window.__set(first.t0 + (end - first.t0) * Math.min(.9999, i / N)); window.__step(40); const c = new window.THREE.Vector3(); I.body.updateMatrixWorld(true); for (const bn of I.body.skeleton.bones) c.add(v.setFromMatrixPosition(bn.matrixWorld)); at.push(c.divideScalar(I.body.skeleton.bones.length)) }
        const soft = at.map((_, i) => { const c = new window.THREE.Vector3(); let n = 0; for (let j = Math.max(0, i - 14); j <= Math.min(N, i + 14); j++) { c.add(at[j]); n++ } return c.divideScalar(n) })
        const cam = window.__cam, d = whole.wide / 2 / Math.tan(cam.fov * Math.PI / 360), a = whole.yaw * Math.PI / 180
        window.__follow = (t) => { const c = soft[Math.min(N, Math.max(0, Math.round((t - first.t0) / (end - first.t0) * N)))]; window.__camOv = { p: [c.x + Math.sin(a) * d, c.y + d * whole.up, c.z + Math.cos(a) * d], l: [c.x, c.y + .1, c.z] } }
        return { t0: first.t0, d: end - first.t0 }
      }
      const I = window.__int, THREE = window.THREE
      window.__loop = seg.d; window.__camOv = null; window.__seek(id, seg.t0, side ? 's' : 'q', false); window.__skip = true
      if (id !== 'rack-pull' && !I.A[id].bench && !(I.A[id].props || []).some((q) => q.nm === 'bench')) I.rackG.clear() // he has stepped away from the rack by now
      if (along) {
        const mid = (t) => { const c = new THREE.Vector3(), v = new THREE.Vector3(), b = I.body.skeleton.bones; window.__set(t); window.__step(40); I.body.updateMatrixWorld(true); for (const bn of b) c.add(v.setFromMatrixPosition(bn.matrixWorld)); return c.divideScalar(b.length) }
        const from = mid(seg.t0), to = mid(seg.t0 + seg.d * .999), way = to.clone().sub(from).setY(0).normalize(), cam = window.__cam, d = along.wide / 2 / Math.tan(cam.fov * Math.PI / 360), a = (yaw ?? window.__yaw(id, side)) * Math.PI / 180
        window.__follow = (t) => { const c = from.clone().lerp(to, (t - seg.t0) / seg.d).addScaledVector(way, along.ahead); c.y = from.y + along.high; window.__camOv = { p: [c.x + Math.sin(a) * d, c.y + d * .16, c.z + Math.cos(a) * d], l: [c.x, c.y, c.z] } }
        return seg
      }
      // frame the whole movement
      const box = new THREE.Box3(), v = new THREE.Vector3()
      for (let i = 0; i <= 12; i++) {
        window.__set(seg.t0 + seg.d * Math.min(.999, i / 12)); window.__step(40)
        const m = I.body.skeleton; for (const bn of m.bones) { v.setFromMatrixPosition(bn.matrix); box.expandByPoint(v) }
      }
      const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3())
      const a = (yaw ?? window.__yaw(id, side)) * Math.PI / 180
      const lying = s.y < 1.4 && s.z > 1
      const wide = Math.abs(Math.cos(a)) * s.x + Math.abs(Math.sin(a)) * s.z + (I.A[id].abm ? .95 : lying ? 1.4 : 1.1), high = s.y + .75
      const cam = window.__cam, d = Math.max(wide, high) / 2 / Math.tan(cam.fov * Math.PI / 360) + .25
      window.__camOv = { p: [c.x + Math.sin(a) * d, Math.max(.35, c.y + d * .16), c.z + Math.cos(a) * d], l: [c.x, c.y + .03, c.z] }
      return seg
    }, { id, side: SIDE.test(id), yaw: VIEW[id], whole: WHOLE[id], along: ALONG[id] })
    const n = Math.max(24, Math.round(info.d * FPS))
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-'))
    const grab = (k, show) => p.evaluate(({ t, c, show }) => {
      window.__set(t); window.__clock(c); if (window.__follow) window.__follow(t); window.__skip = !show; window.__step(1000 / 24)
      return show ? window.__canvas.toDataURL('image/jpeg', .95).slice(23) : ''
    }, { t: info.t0 + info.d * Math.min(.9999, (k % n) / n), c: (k / n) * info.d, show })
    if (!WHOLE[id]) for (let k = 0; k < n; k++) await grab(k, false) // one silent rep, so glow and grip have settled
    const want = STILLS ? Array.from({ length: STILLS }, (_, i) => n + Math.floor((i * n) / STILLS)) : Array.from({ length: n }, (_, i) => n + i)
    for (let k = n, j = 0; k < 2 * n; k++) if (want.includes(k)) fs.writeFileSync(path.join(dir, `${String(j++).padStart(4, '0')}.jpg`), Buffer.from(await grab(k, true), 'base64')); else await grab(k, false)
    const ff = (...a) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...a])
    if (STILLS) ff('-i', path.join(dir, '%04d.jpg'), '-vf', `tile=${STILLS}x1`, '-frames:v', '1', path.join(out, id + '.jpg'))
    else {
      const input = ['-framerate', String(FPS), '-i', path.join(dir, '%04d.jpg')]
      ff(...input, '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', path.join(out, id + '.mp4'))
      ff(...input, '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '0', '-row-mt', '1', '-threads', '2', '-pix_fmt', 'yuv420p', '-an', path.join(out, id + '.webm'))
      ff('-i', path.join(dir, `${String(Math.floor(n * .45)).padStart(4, '0')}.jpg`), '-c:v', 'libwebp', '-quality', '72', path.join(out, id + '.webp'))
    }
    fs.rmSync(dir, { recursive: true })
    console.log(id, `${info.d.toFixed(2)}s`, n, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's')
  }
  await b.close(); srv.close()
}
main().catch((e) => { console.error(e); process.exit(1) })
