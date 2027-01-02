/**
 * Puts the test version of the simple layout together (src/lib/simple.ts), with a made-up person, in dist-simple.
 *   VITE_SIMPLE=1 npx vite build --outDir dist-simple && node tools/simple-preview.cjs
 * What a test page can't use is left out: the camera readers, the form checker and the offline copy.
 */
const fs = require('node:fs'), path = require('node:path')
const out = path.resolve('dist-simple')
// KEEP_READER=1 keeps the reader of labels and scale screenshots
const reader = !!process.env.KEEP_READER
for (const d of ['ocr', 'pose', 'splash', ...(reader ? [] : ['reader'])]) fs.rmSync(path.join(out, d), { recursive: true, force: true })
for (const f of fs.readdirSync(out)) if (/^(sw|workbox|push-sw|lock-sw)|\.webmanifest$|^version\.json$/.test(f)) fs.rmSync(path.join(out, f))
for (const f of ['about.html', 'privacy.html', 'pages.css', 'checks.json', 'icon-maskable.svg']) fs.rmSync(path.join(out, f), { force: true })
for (const f of fs.readdirSync(path.join(out, 'assets'))) if ((/\.wasm$/.test(f) && !(reader && f.startsWith('ort-'))) || /^inter-(cyrillic|greek|vietnamese)/.test(f)) fs.rmSync(path.join(out, 'assets', f))
if (reader) {
  // the page host refuses .onnx files, so there they travel under another ending
  for (const f of ['find', 'read']) fs.renameSync(path.join(out, 'reader', f + '.onnx'), path.join(out, 'reader', f + '.wasm'))
  for (const f of fs.readdirSync(path.join(out, 'assets'))) if (f.startsWith('reader.worker')) { const x = path.join(out, 'assets', f); fs.writeFileSync(x, fs.readFileSync(x, 'utf8').replace(/(find|read)\.onnx/g, '$1.wasm')) }
}
// A test page may only have a few hundred files, so the pictures of a folder travel as one file. A few clips stay, the other exercises show a still.
const CLIPS = /^(barbell-(back-squat|bench-press|row|curl)|dumbbell-(bench-press|curl|shoulder-press|romanian-deadlift)|conventional-deadlift|romanian-deadlift|hip-thrust|walking-lunge|goblet-squat|plank|dead-bug|overhead-press|pull-up|lat-pulldown|seated-cable-row|lateral-raise|face-pull|incline-dumbbell-press|triceps-pushdown|standing-calf-raise|push-up)\.mp4$/
for (const f of fs.readdirSync(path.join(out, 'demos'))) if (!f.endsWith('.webp') && !(CLIPS.test(f))) fs.rmSync(path.join(out, 'demos', f))
for (const [dir, type] of [['demos', 'webp'], ['meals', 'webp'], ['badges', 'svg']]) {
  const pack = {}
  for (const f of fs.readdirSync(path.join(out, dir))) if (f.endsWith('.' + type)) { pack[f] = fs.readFileSync(path.join(out, dir, f), 'base64'); fs.rmSync(path.join(out, dir, f)) }
  fs.writeFileSync(path.join(out, `${dir}.json`), JSON.stringify(pack))
}
const pics = `<script>
// Pictures come out of one file for each folder, the first time one of them is on the screen.
(function () {
  var packs = {}, set = Element.prototype.setAttribute, get = function (dir) { return packs[dir] = packs[dir] || fetch(dir + '.json').then(function (r) { return r.json() }) }
  // React also sets the address of a picture directly
  var src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')
  Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, get: src.get, set: function (v) { this.setAttribute('src', v) } })
  Element.prototype.setAttribute = function (name, value) {
    var m = (name === 'src' || name === 'poster' || name === 'href') && /(?:^|\\/)(demos|meals|badges)\\/([^/?]+\\.(webp|svg))/.exec(value), el = this
    if (!m) return set.call(el, name, value)
    el['pic-' + name] = value
    get(m[1]).then(function (p) { if (p[m[2]] && el['pic-' + name] === value) set.call(el, name, 'data:image/' + (m[3] === 'svg' ? 'svg+xml' : 'webp') + ';base64,' + p[m[2]]) }).catch(function () {})
  }
})()
</script>`
const seed = `<script>
// A made-up person, four weeks in. Only on the first visit, so what is tapped in the test stays.
(function () { try {
  if (localStorage.getItem('muscle-test') === 'new') return // the test bar asked for someone new
  var day = function (n) { var d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
  // the day of the first visit is always a workout day, so the start button is there to try
  var now = (new Date().getDay() + 6) % 7, days = [now, (now + 2) % 7, (now + 3) % 7, (now + 5) % 7].sort()
  var monday = -((new Date().getDay() + 6) % 7), weights = {}
  for (var i = 1; i < 22; i++) weights[day(-i)] = Math.round((81 - i * 0.03) * 100) / 100
  // the older numbers, so the month, the year and the total have something to show
  for (i = 24; i < 420; i += 3) weights[day(-i)] = Math.round((80.4 - (i - 21) * 0.011 + Math.sin(i) * 0.25) * 100) / 100
  var typed = [], waists = {}, arm = {}, chest = {}
  for (i = 0; i < 13; i++) { typed.push({ id: 'b' + i, date: day(-5 - i * 30), exId: 'bench-press', kg: Math.round((95 - i * 1.6) * 10) / 10, reps: 1 }, { id: 's' + i, date: day(-8 - i * 30), exId: 'back-squat', kg: Math.round((125 - i * 2.4) * 10) / 10, reps: 1 }); waists[day(-6 - i * 30)] = 84 - i * 0.1; arm[day(-6 - i * 30)] = 38 - i * 0.2; chest[day(-6 - i * 30)] = 104 - i * 0.4 }
  var scale = { fat: {}, muscle: {}, water: {} }
  for (i = 3; i < 400; i += 7) { scale.fat[day(-i)] = Math.round((17.5 + i * 0.006 + Math.sin(i) * 0.4) * 10) / 10; scale.muscle[day(-i)] = Math.round((63 - i * 0.008) * 10) / 10; scale.water[day(-i)] = 58 + (i % 3) / 2 }
  var checks = {}, seen = ['best', 'bests:10', 'bests:25']
  for (i = 1; i < 60; i++) checks[day(-i)] = { sleep: 'okay', sore: 'none', hours: 6.5 + (i % 4) / 2 }
  // someone who opened an older test version keeps what they did there, and only gets the older numbers added
  var had = localStorage.getItem('muscle-app')
  if (had) {
    if (localStorage.getItem('muscle-test') === '2') return
    try {
      var old = JSON.parse(had), st = old.state
      if (st.done) {
        st.weights = Object.assign({}, weights, st.weights); st.waists = Object.assign({}, waists, st.waists); st.checks = Object.assign({}, checks, st.checks)
        st.measures = Object.assign({ arm: arm, chest: chest }, st.measures); st.typedMax = typed.concat(st.typedMax || []); st.badgesSeen = seen.concat(st.badgesSeen || [])
        localStorage.setItem('muscle-app', JSON.stringify(old))
      }
      localStorage.setItem('muscle-test', '2')
    } catch (e) { /* keep it as it is */ }
    return
  }
  localStorage.setItem('muscle-test', '2')
  localStorage.setItem('muscle-app', JSON.stringify({ version: 7, state: { done: true, units: 'imperial', unitsSet: true, step: 0, programStart: day(monday - 21), strength: {}, health: { at: day(-21), see: false }, weights: weights, badgesSeen: seen, typedMax: typed, waists: waists, measures: { arm: arm, chest: chest }, scale: scale, checks: checks,
    help: { asked: 'no', tips: ['gym', 'circuit', 'partners', 'import', 'shake'], seen: 999 },
    profile: { name: 'Sam', sex: 'male', age: 30, heightCm: 180, weightKg: 80, goal: 'lean', level: 'intermediate', focus: 'both', daysPerWeek: 4, availableDays: days, sessionMins: 60, warmMins: 10, workMins: 45, coolMins: 5, checkTimes: false, activeNow: false, activities: [],
      equipment: ['barbell', 'dumbbells', 'cables', 'pullup'], gear: ['barbell', 'dumbbells', 'flat-bench', 'rack', 'safety-bars', 'cables', 'pullup'], platesKg: [2.268, 4.536, 11.34, 20.412], dumbbellsKg: [4.536, 9.072, 13.608, 18.144, 22.68], kettlebellsKg: [], injuries: [], appetite: 'normal', meals: 3,
      budget: 'normal', diet: 'normal', dislikes: '', phone: 'android', calendar: 'none', remindMethods: ['inapp'], remindCount: 'morning' } } }))
} catch (e) { /* no storage: the quiz comes first */ } })()
</script>`
const file = path.join(out, 'index.html')
let html = fs.readFileSync(file, 'utf8')
  .replace(/\s*<link rel="(apple-touch-startup-image|manifest)"[^>]*>/g, '')
  .replace(/<title>.*?<\/title>/, '<title>' + (process.env.TITLE || 'Muscle simple layout test') + '</title>\n    <meta name="claude:search" content="Test version of a workout and eating app with a simpler layout. People tap through the Plan and Workout tabs of a made-up person, start a workout, open the rings and use one plus button to add food, a workout, weight or sleep. Dark phone app with five tabs at the bottom.">')
  .replace('<script>', () => seed + '\n    ' + pics + '\n    <script>').replace(/^<!doctype html>/i, '<!DOCTYPE html>')
fs.writeFileSync(file, html)
// the made-up people of src/lib/people.test.ts (PEOPLE_OUT=people.json), one file each
if (process.env.PEOPLE) {
  const { today, people } = JSON.parse(fs.readFileSync(process.env.PEOPLE, 'utf8'))
  fs.mkdirSync(path.join(out, 'people'), { recursive: true })
  for (const x of people) fs.writeFileSync(path.join(out, 'people', x.id + '.json'), JSON.stringify({ today, state: x.state }))
}
