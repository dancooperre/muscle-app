import { expect, test, type Page } from '@playwright/test'

// Made-up people and plans only. A Monday, so the first workout of the week is today.
const NOW = new Date('2026-12-21T09:00:00')
const person = {
  name: 'Sam', sex: 'male', age: 30, heightCm: 180, weightKg: 80, goal: 'lean', level: 'intermediate', focus: 'both', daysPerWeek: 4,
  sessionMins: 60, warmMins: 10, workMins: 45, coolMins: 5, checkTimes: false, activeNow: false, activities: [],
  equipment: ['barbell', 'dumbbells', 'cables', 'pullup'], gear: ['barbell', 'dumbbells', 'flat-bench', 'rack', 'safety-bars', 'cables', 'pullup'],
  platesKg: [2.268, 4.536, 11.34, 20.412], dumbbellsKg: [4.536, 9.072, 13.608, 18.144, 22.68], kettlebellsKg: [], injuries: [], appetite: 'normal', meals: 3,
  budget: 'normal', diet: 'normal', dislikes: '', phone: 'android', calendar: 'none', remindMethods: ['inapp'], remindCount: 'morning',
}
const TIPS = ['gym', 'circuit', 'partners', 'import', 'shake']

/** Opens the app as someone who already finished the quiz, or as a brand new person. */
async function open(page: Page, path: string, state?: object, now = NOW) {
  await page.clock.install({ time: now })
  if (state) {
    await page.addInitScript((s) => { if (!localStorage.getItem('muscle-app')) localStorage.setItem('muscle-app', s) },
      JSON.stringify({ state: { done: true, units: 'imperial', unitsSet: true, step: 0, programStart: '2026-12-07', strength: {}, health: { at: '2026-12-01', see: false }, profile: person, help: { asked: 'no', tips: TIPS, seen: 999 }, ...state }, version: 7 }))
  }
  await page.goto(`/#${path}`)
}
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('muscle-app')!).state)
// The simple Plan and Workout: one + for everything they log, one line for questions, and a ... menu for the rest of a workout.
async function add(page: Page, ...steps: string[]) {
  await page.getByRole('button', { name: 'Add something' }).click()
  for (const s of steps) await page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${s}`) }).first().click()
}
/** Opens "Needs your answer", and goes on with Later until the question with these words is there. */
async function answer(page: Page, words?: string) {
  await page.getByRole('button', { name: /^Needs your answer/ }).click()
  if (!words) return
  const it = page.getByRole('region', { name: 'Needs your answer' }).getByText(words).first()
  for (let i = 0; i < 12 && !(await it.isVisible()); i++) await page.getByRole('button', { name: 'Later, show me the next one' }).click()
  await expect(it).toBeVisible()
}
const own = async (page: Page) => { await page.getByRole('button', { name: /^Change workout/ }).click(); await page.getByRole('button', { name: /Create your own workout/ }).click() }
const listView = async (page: Page) => { await page.getByRole('button', { name: 'More for this workout' }).click(); await page.getByRole('button', { name: 'Start in list view' }).click() }
/** Opens one of the folded lines in Settings. */
const unfold = (page: Page, title: string | RegExp) => page.getByRole('button', { name: title, exact: true }).click()
/** Nothing may be wider than the phone. */
async function fits(page: Page) {
  const w = page.viewportSize()!.width
  expect(await page.evaluate(() => document.documentElement.scrollWidth), `${page.url()} is too wide`).toBeLessThanOrEqual(w)
}

let errors: string[]
test.beforeEach(({ page }) => { errors = []; page.on('pageerror', (e) => errors.push(e.message)) })
test.afterEach(() => { expect(errors).toEqual([]) })

test('a new person finishes the quiz and keeps their answers', async ({ page }) => {
  await open(page, '/')
  await page.getByRole('button', { name: 'Not now' }).click()
  await page.getByRole('button', { name: 'Okay' }).click()
  await page.getByRole('button', { name: /^Start/ }).or(page.getByRole('link', { name: /^Start/ })).first().click()
  await page.getByLabel('Month').selectOption('5')
  await page.getByLabel('Day', { exact: true }).fill('14')
  await page.getByLabel('Year').fill('2016')
  await page.getByPlaceholder('Your first name').fill('Sam')
  await expect(page.getByText('ages 13 and up')).toBeVisible() // too young: no way on, and nothing saved
  await page.getByLabel('Year').fill('1998')
  const next = page.getByRole('button', { name: /^(Next|Continue|See my plan|Finish|Done)/ })
  for (let i = 0; i < 14 && !page.url().includes('/goals'); i++) {
    await fits(page)
    // answer whatever is still open on this screen with its first choice
    for (const group of await page.getByRole('group').all()) {
      if (await group.locator('[aria-pressed="true"]').count()) continue
      const first = group.locator('button[aria-pressed]:enabled').first()
      if (await first.count()) await first.click()
    }
    // and the number boxes: feet, inches, weight
    for (const [label, value] of [[/feet/, '5'], [/inches/, '10'], [/weigh/, '160']] as const) {
      const box = page.getByRole('textbox', { name: label })
      if (await box.count() && !(await box.inputValue())) await box.fill(value)
    }
    await next.first().click()
    await page.waitForTimeout(150)
  }
  // the last step: a goal for the year
  await expect(page.getByRole('heading', { name: 'What do you want to reach?' })).toBeVisible()
  await fits(page)
  await page.getByRole('button', { name: /^In my own words/ }).click()
  await page.getByRole('button', { name: 'Try a new sport' }).click()
  await page.getByRole('button', { name: 'Save this goal' }).click()
  await page.getByRole('button', { name: 'Go to my plan' }).click()
  await expect(page).toHaveURL(/\/plan/)
  await expect(page.getByText('Hey Sam')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Hey Sam')).toBeVisible()
  expect((await saved(page)).profile.name).toBe('Sam')
})

test('ticks several exercises on one screen, and they all go in together', async ({ page }) => {
  await open(page, '/workout', {})
  await own(page)
  await page.getByRole('button', { name: /^Rotation 1, place 1, empty/ }).click()
  const sheet = page.getByRole('dialog', { name: /^Add to rotation/ }), box = sheet.getByRole('checkbox')
  await expect(sheet.getByRole('button', { name: /Show all/ })).toHaveCount(0)
  expect(await box.count()).toBeGreaterThan(6)
  await box.nth(0).click()
  await box.nth(1).click()
  await box.nth(2).click()
  await box.nth(2).click()
  await sheet.getByRole('button', { name: 'Biceps', exact: true }).click()
  await box.nth(0).click()
  await fits(page)
  await sheet.getByRole('button', { name: 'Add 3 exercises' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByText(/^3 exercises ·/)).toBeVisible()
  // Back keeps the ticks too
  await page.getByRole('button', { name: /^Rotation 1, place 4, empty/ }).click()
  await sheet.getByRole('button', { name: 'Calves', exact: true }).click()
  await box.nth(0).click()
  await sheet.getByRole('button', { name: 'Close', exact: true }).first().click()
  await expect(page.getByText(/^4 exercises ·/)).toBeVisible()
  // the grid: a second rotation, move one down, then delete the row
  await page.getByRole('button', { name: 'Add a rotation' }).click()
  await sheet.getByRole('button', { name: 'Triceps', exact: true }).click()
  await box.nth(0).click()
  await sheet.getByRole('button', { name: 'Add 1 exercise' }).click()
  const second = page.getByRole('region', { name: 'Rotation 2' })
  await expect(second.getByRole('listitem')).toHaveCount(4)
  await page.getByRole('region', { name: 'Rotation 1' }).getByRole('listitem').first().getByRole('button').click()
  await page.getByRole('button', { name: /^Move .* to the rotation below/ }).click()
  await fits(page)
  await expect(second.getByText(/3 rounds/)).toBeVisible()
  await second.getByRole('button', { name: 'Change Rotation 2' }).click()
  await second.getByRole('button', { name: 'Delete rotation' }).click()
  await expect(second).toHaveCount(0)
  await expect(page.getByText(/^3 exercises ·/)).toBeVisible()
})

test('makes a kettlebell complex with one bell', async ({ page }) => {
  await open(page, '/workout', { profile: { ...person, equipment: ['kettlebells'], gear: ['kettlebells'], kettlebellsKg: [8, 16] } })
  await own(page)
  await page.getByRole('button', { name: 'Build a complex' }).click()
  const sheet = page.getByRole('dialog', { name: 'Build a kettlebell complex' })
  await expect(sheet.getByRole('button', { name: 'Kettlebell', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await sheet.getByRole('searchbox').fill('halo')
  await sheet.getByRole('checkbox', { name: 'Kettlebell halo' }).click()
  await sheet.getByRole('searchbox').fill('kettlebell row')
  await sheet.getByRole('checkbox', { name: 'Kettlebell row' }).click()
  await sheet.getByRole('button', { name: 'Add 2 exercises' }).click()
  await expect(page.getByText(/Put it down only at the end/)).toBeVisible()
  await fits(page)
  const s = Object.values((await saved(page)).sessions)[0] as { exercises: { target: { kg: number } }[] }
  expect(new Set(s.exercises.map((e) => e.target.kg)).size).toBe(1)
})

const CIRCUIT = ['Exercise,Rd 1,Rd 2,Rd 3,Notes', 'Goblet squat,12,12,12,Chest up', 'Push-up,10,10,10,', 'Dumbbell row,10,10,10,', 'Lateral raise,12,12,12,'].join('\n')

test('the next set works from the lock screen', async ({ page, context }, info) => {
  test.skip(!/Pixel|Galaxy|Android/.test(info.project.name), 'iPhones show no buttons there')
  await context.grantPermissions(['notifications'])
  await open(page, '/workout', {})
  await page.getByRole('button', { name: 'Start gym mode' }).click()
  const start = page.getByRole('dialog', { name: 'Before you start' })
  await start.getByRole('button', { name: /Just the main workout/ }).click()
  await start.getByRole('button', { name: /^Looks good/ }).click()
  const bars = start.getByRole('button', { name: /^Safety bars/ })
  if (await bars.isVisible()) { await bars.click(); await start.getByRole('button', { name: /^Looks good/ }).click() }
  const gym = page.getByRole('dialog', { name: 'Gym mode' })
  await expect(gym).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  const see = (state: string) => page.evaluate((v) => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')) }, state)
  const cards = () => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications({ tag: 'set' })).map((n) => ({ title: n.title, body: n.body, id: (n.data as { id: string }).id, buttons: (n as unknown as { actions: { title: string }[] }).actions.map((a) => a.title) })))
  const sets = async () => ((await saved(page)).sessions['2026-12-21'].exercises as { sets: { kg: number }[] }[]).flatMap((e) => e.sets)
  await page.waitForTimeout(400) // the app gets hold of its service worker a moment after it is ready
  await see('hidden')
  await expect.poll(async () => (await cards()).length).toBe(1)
  // the buttons themselves are drawn by the phone, so the tap is given to the service worker
  const sw = context.serviceWorkers()[0]
  const tap = (id: string, action: string) => sw.evaluate(([i, a]) => { void (self as unknown as { lockTap: (i: string, a: string) => Promise<void> }).lockTap(i, a) }, [id, action])
  // light sets come first and have no heavier weight, only Skip
  for (let i = 0; i < 4 && (await cards())[0].buttons[1] === 'Skip'; i++) {
    const { id } = (await cards())[0]
    await tap(id, 'done')
    await expect.poll(async () => (await cards())[0].id).not.toBe(id)
  }
  const first = (await cards())[0]
  expect(first.buttons).toEqual(['Done, next', expect.stringMatching(/^Go to /)])
  await tap(first.id, 'up')
  await expect.poll(async () => (await cards())[0].body).not.toBe(first.body)
  await tap(first.id, 'done')
  await expect.poll(async () => (await cards())[0].id).not.toBe(first.id) // the text can say "Logged" from the light set before
  expect((await cards())[0].body).toMatch(/^Logged /)
  await tap(first.id, 'done') // the old card again: nothing happens
  const second = (await cards())[0]
  await tap(second.id, 'done')
  await expect.poll(async () => (await cards())[0].id).not.toBe(second.id) // wait for this tap too, or the app opens before it is written down
  expect(await sets()).toHaveLength(0) // the app is still asleep
  await see('visible')
  await expect.poll(async () => (await sets()).length).toBe(2)
  await expect.poll(async () => (await cards()).length).toBe(0)
  await fits(page)
})

test('imports a circuit from a spreadsheet and runs it in gym mode', async ({ page }) => {
  await open(page, '/mine', {})
  await page.getByRole('button', { name: 'Import my plan' }).first().click()
  await page.locator('input[type=file]').first().setInputFiles({ name: 'Monday.csv', mimeType: 'text/csv', buffer: Buffer.from(CIRCUIT) })
  const save = page.getByRole('button', { name: 'Save this plan' })
  await expect(save).toBeVisible()
  await fits(page)
  await save.click()
  await page.goto('/#/workout')
  await page.getByRole('button', { name: 'Start gym mode' }).click()
  const start = page.getByRole('dialog', { name: 'Before you start' })
  if (await start.isVisible()) {
    await start.getByRole('button', { name: /^Looks good/ }).click()
  }
  const gym = page.getByRole('dialog', { name: 'Gym mode' })
  await expect(gym).toBeVisible()
  await fits(page)
  const hands = gym.getByRole('switch', { name: /Hands-free/ }).or(gym.getByRole('checkbox', { name: /Hands-free/ })).or(gym.getByRole('button', { name: /Hands-free/ })).first()
  await hands.click()
  let done = 0
  for (let i = 0; i < 60; i++) {
    const rate = gym.getByRole('button', { name: /^Ideal/ }), skip = gym.getByRole('button', { name: /^(Skip rest|Go now)/ }), set = gym.getByRole('button', { name: /^Done$/ })
    if (await rate.count()) await rate.first().click()
    else if (await skip.count()) await skip.first().click()
    else if (await set.count()) { await set.first().click(); done++ } else break
    await page.waitForTimeout(60)
  }
  expect(done).toBe(12)
  await gym.getByRole('button', { name: 'Finish workout' }).click()
  const session = (await saved(page)).sessions['2026-12-21']
  expect(session.exercises.map((e: { sets: unknown[] }) => e.sets.length)).toEqual([3, 3, 3, 3])
  expect(session.finishedAt).toBeTruthy()
})

test('ends a workout early and makes one longer', async ({ page }) => {
  await open(page, '/workout', {})
  await listView(page)
  const start = page.getByRole('dialog', { name: 'Before you start' })
  await start.getByRole('button', { name: /^Looks good/ }).click()
  const bars = start.getByRole('button', { name: /^Safety bars/ })
  if (await bars.isVisible()) { await bars.click(); await start.getByRole('button', { name: /^Looks good/ }).click() }
  await page.getByRole('button', { name: 'Log set' }).first().click()
  type S = { finishedAt?: number; exercises: { sets: unknown[]; plan: unknown[] }[] }
  const now = async () => (await saved(page)).sessions['2026-12-21'] as S
  const plan = (s: S) => s.exercises.reduce((n, e) => n + e.plan.length, 0)
  const before = plan(await now())
  await page.getByRole('button', { name: 'Open gym mode' }).click()
  const gym = page.getByRole('dialog', { name: 'Gym mode' })
  await gym.getByRole('button', { name: 'Add time' }).click()
  const more = page.getByRole('dialog', { name: 'Add time' })
  await more.getByRole('button', { name: '+15 min' }).click()
  await fits(page)
  await more.getByRole('button', { name: /^Add (more of the same|new exercises), about/ }).first().click()
  await expect(more).toHaveCount(0)
  expect(plan(await now())).toBeGreaterThan(before)
  await fits(page)
  await gym.getByRole('button', { name: 'End early' }).click()
  const end = page.getByRole('dialog', { name: 'End early?' })
  await fits(page)
  await end.getByRole('button', { name: /^Finish now/ }).click()
  await expect(gym.getByText('You stopped early today, and it still counts.')).toBeVisible()
  await page.getByRole('button', { name: 'Keep going' }).click() // the badge for their first workout
  await gym.getByRole('button', { name: 'Chest', exact: true }).click()
  await expect(gym.getByRole('region', { name: 'Chest' })).toContainText('Doorway chest stretch')
  expect((await saved(page)).sessions['2026-12-21'].sore).toEqual(['chest'])
  const s = await now()
  expect(s.finishedAt).toBeTruthy()
  expect(s.exercises.reduce((n, e) => n + e.sets.length, 0)).toBe(1)
})

const finished = { sessions: { '2026-12-21': { date: '2026-12-21', focus: 'Upper', deload: false, startedAt: 1, finishedAt: 60001, exercises: [{ exId: 'bench-press', range: [6, 10], target: { kg: 61.235, reps: 8 }, plan: [{ reps: 8, kg: 61.235 }], first: false, sets: [{ reps: 8, kg: 61.235, at: 1000 }] }] } } }
test('after a workout: are you sore, and what helps', async ({ page }) => {
  await open(page, '/workout', { ...finished, profile: { ...person, injuries: ['knee'] } })
  await page.getByRole('button', { name: 'Keep going' }).click() // the badge for their first workout
  const q = page.getByRole('group', { name: 'Are you sore?' })
  await q.getByRole('button', { name: 'Not sore' }).click()
  await expect(page.getByText('Soreness often starts a day later')).toBeVisible()
  await q.getByRole('button', { name: 'Upper back' }).click()
  await q.getByRole('button', { name: 'Front of thighs' }).click()
  await expect(q.getByRole('button', { name: 'Not sore' })).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByRole('region', { name: 'Upper back' })).toContainText('Foam roller, if you have one')
  await expect(page.getByRole('region', { name: 'Front of thighs' })).not.toContainText('Foam roller') // their knee
  await expect(page.getByText(/ask a doctor\.$/)).toBeVisible()
  await fits(page)
  await page.reload()
  await expect(q.getByRole('button', { name: 'Upper back' })).toHaveAttribute('aria-pressed', 'true')
  expect((await saved(page)).sessions['2026-12-21'].sore).toEqual(['upper-back', 'quads'])
})

test('under 18, sharp pain means telling an adult', async ({ page }) => {
  await open(page, '/workout', { ...finished, profile: { ...person, age: 15 } })
  await page.getByRole('button', { name: 'Keep going' }).click() // the badge for their first workout
  await page.getByRole('group', { name: 'Are you sore?' }).getByRole('button', { name: 'Calves' }).click()
  await expect(page.getByText(/tell a parent, your coach or another adult/)).toBeVisible()
  await fits(page)
})

test('closing the app during a rest loses nothing', async ({ page }) => {
  await open(page, '/workout', {})
  await listView(page)
  const start = page.getByRole('dialog', { name: 'Before you start' })
  if (await start.isVisible()) {
    await start.getByRole('button', { name: /^Looks good/ }).click()
    const bars = start.getByRole('button', { name: /^Safety bars/ })
    if (await bars.isVisible()) { await bars.click(); await start.getByRole('button', { name: /^Looks good/ }).click() }
  }
  await page.getByRole('button', { name: 'Log set' }).first().click()
  const count = (s: { sessions: Record<string, { exercises: { sets: unknown[] }[] }> }) => s.sessions['2026-12-21'].exercises.reduce((n, e) => n + e.sets.length, 0)
  expect(count(await saved(page))).toBe(1)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Log set' }).first()).toBeVisible()
  expect(count(await saved(page))).toBe(1)
})

test('the shake builder starts empty and counts as you add and move a slider', async ({ page }) => {
  await open(page, '/shake', {})
  await expect(page.getByText('What is in your shake?')).toBeVisible()
  await expect(page.getByRole('slider')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'I drank this' })).toHaveCount(0)
  await fits(page)
  await page.getByRole('button', { name: 'Banana', exact: true }).click()
  const slider = page.getByRole('slider').first()
  const before = await page.locator('main').innerText()
  await slider.focus()
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowRight')
  await expect.poll(() => page.locator('main').innerText()).not.toBe(before)
  await page.reload() // what they are still making is not lost
  await expect(page.getByRole('button', { name: 'Remove Banana' })).toBeVisible()
  await page.getByRole('button', { name: 'Start over' }).click()
  await expect(page.getByRole('slider')).toHaveCount(0)
  expect((await saved(page)).food.draft).toBeUndefined()
})

test('a shake they drink is saved, the glass is empty again, and one question logs it the next time', async ({ page }) => {
  await open(page, '/shake', {})
  await page.getByRole('button', { name: 'Banana', exact: true }).click()
  await page.getByRole('button', { name: 'I drank this' }).click() // no name typed
  await expect(page.getByText('You drank your shake')).toBeVisible()
  await expect(page.getByRole('slider')).toHaveCount(0)
  let s = await saved(page)
  expect(s.food.favs).toHaveLength(1)
  const name = s.food.favs[0].name as string
  const row = page.getByRole('list', { name: 'Your shakes' }).getByRole('button', { name: new RegExp(`^${name}`) })
  await row.click()
  await expect(page.getByText('Did you change it, or is it the same?')).toBeVisible()
  await fits(page)
  await page.getByRole('button', { name: 'Same, I drank this' }).click()
  await expect(page.getByText('2 shakes today')).toBeVisible()
  // changed: only today counts it, the saved one stays
  await row.click()
  await page.getByRole('button', { name: 'I changed it' }).click()
  await expect(page.getByText(`Changing ${name}`)).toBeVisible()
  await page.getByRole('slider').first().focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('button', { name: 'Save the changes' })).toBeVisible()
  await fits(page)
  await page.getByRole('button', { name: 'I drank this' }).click()
  await expect(page.getByText('3 shakes today')).toBeVisible()
  const amounts = s.food.favs[0].amounts
  s = await saved(page)
  expect(s.food.favs).toHaveLength(1); expect(s.food.favs[0].amounts).toEqual(amounts)
  const log = (Object.values(s.food.days)[0] as { log: { kcal: number }[] }).log
  expect(log).toHaveLength(3); expect(log[0].kcal).toBe(log[1].kcal); expect(log[2].kcal).toBeGreaterThan(log[1].kcal)
  // the panel on the side, also from the Eat tab
  await page.goto('/#/eat?part=shakes')
  await page.getByRole('button', { name: 'My shakes' }).click()
  const side = page.getByRole('dialog', { name: 'My shakes' })
  await expect(side.getByRole('list', { name: 'Most made' })).toContainText('3 times')
  for (const folder of ['Recent', 'All shakes']) { await side.getByRole('button', { name: folder }).click(); await expect(side.getByRole('list', { name: folder })).toContainText(name) }
  await fits(page)
  await side.getByRole('list').getByRole('button', { name: new RegExp(`^${name}`) }).click()
  await side.getByRole('button', { name: 'I changed it' }).click()
  await expect(page.getByText(`Changing ${name}`)).toBeVisible()
})

test('a shake gets a name, and one tap has it again', async ({ page }) => {
  await open(page, '/shake', {})
  await page.getByRole('button', { name: 'Banana', exact: true }).click()
  await page.getByLabel('Name this shake').fill('Morning shake')
  await page.getByRole('button', { name: 'Save it for later' }).click()
  await expect(page.getByRole('list', { name: 'Your shakes' })).toContainText('Morning shake')
  await expect(page.getByRole('slider')).toHaveCount(0)
  await fits(page)
  // it is under Shakes in Meals too, next to ours
  await page.goto('/#/meals')
  await page.getByRole('button', { name: 'Shakes', exact: true }).click()
  const shakes = page.getByRole('list', { name: 'Shakes' })
  await expect(shakes.getByRole('listitem').first()).toContainText('Morning shake')
  await shakes.getByRole('button', { name: 'Do not show Budget' }).click()
  await expect(page.getByText('Budget is off this list.')).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await fits(page)
  await shakes.getByRole('button', { name: /^Budget/ }).click()
  await expect(page.getByRole('heading', { name: 'Shake builder' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Budget' })).toBeVisible()
  await page.getByRole('link', { name: 'Meals' }).click()
  await expect(shakes).toBeVisible()
  await page.goto('/#/eat?part=shakes')
  await expect(page.getByText('Drink it again')).toHaveCount(0) // no list of past shakes
  await page.getByRole('button', { name: 'Pick a different shake today' }).click()
  await page.getByRole('list', { name: 'Shakes for today' }).getByRole('button', { name: /^Morning shake/ }).click()
  await expect(page.getByRole('heading', { name: "Today's shake: Morning shake" })).toBeVisible()
  await page.goto('/#/eat')
  await page.getByRole('checkbox', { name: /^Shake: Morning shake/ }).click()
  await expect(page.getByRole('checkbox', { name: /Shake: Morning shake/ })).toHaveAttribute('aria-checked', 'true')
  await fits(page)
})

test('the same shake again and again becomes the default when they say yes, and another one still fits in', async ({ page }) => {
  const log = (d: string) => ({ [d]: { meals: {}, log: [{ id: `s${d}`, name: 'Lean bulk', kind: 'shake', kcal: 650, protein: 60 }] } })
  await open(page, '/eat', { food: { days: { ...log('2026-12-26'), ...log('2026-12-27'), ...log('2026-12-28') }, favs: [], shopping: [] } }, new Date('2026-12-28T10:00:00'))
  await answer(page, 'as your default shake?')
  await page.getByRole('button', { name: 'Yes, make it my default' }).click()
  await page.getByRole('button', { name: 'Shakes', exact: true }).click()
  await expect(page.getByRole('heading', { name: "Today's shake: Lean bulk" })).toBeVisible()
  await page.getByRole('button', { name: 'Pick a different shake today' }).click()
  await page.getByRole('list', { name: 'Shakes for today' }).getByRole('button', { name: /^Budget/ }).click()
  await expect(page.getByRole('heading', { name: "Today's shake: Budget" })).toBeVisible()
  await fits(page)
  expect((await saved(page)).food.main).toBe('lean')
})

/** A photo of a made-up pack on a table: 12 megapixels, a small barcode, held a little crooked, with uneven light. */
const packPhoto = (page: Page, code: string) => page.evaluate((c) => {
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
  const flip = (t: string) => t.replace(/./g, (x) => (x === '0' ? '1' : '0')), back = (t: string) => [...t].reverse().join('')
  const kinds = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'][Number(c[0])]
  const bars = `101${[...c.slice(1, 7)].map((d, k) => (kinds[k] === 'L' ? L[+d] : back(flip(L[+d])))).join('')}01010${[...c.slice(7)].map((d) => flip(L[+d])).join('')}101`
  const v = document.createElement('canvas'); v.width = 4000; v.height = 3000
  const x = v.getContext('2d')!, g = x.createLinearGradient(0, 0, 4000, 3000)
  x.fillStyle = '#8a7358'; x.fillRect(0, 0, 4000, 3000)
  x.translate(2300, 1700); x.rotate(0.12)
  x.fillStyle = '#c23b2e'; x.fillRect(-1300, -1000, 2600, 2100); x.fillStyle = '#fff'; x.font = 'bold 260px sans-serif'; x.fillText('Oat bites', -1100, -600)
  x.fillRect(300, 300, 760, 420); x.fillStyle = '#1b1b1b'
  ;[...bars].forEach((b, k) => { if (b === '1') x.fillRect(395 + k * 6, 340, 6, 270) })
  x.font = '60px sans-serif'; x.fillText(`${c[0]} ${c.slice(1, 7)} ${c.slice(7)}`, 420, 680)
  x.setTransform(1, 0, 0, 1, 0, 0); g.addColorStop(0, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(0,0,0,.45)'); x.fillStyle = g; x.fillRect(0, 0, 4000, 3000)
  return v.toDataURL('image/jpeg', 0.8).split(',')[1]
}, code)

test('a barcode in a chosen photo is read, and the food is found', async ({ page }) => {
  await open(page, '/scan', {})
  const asked: string[] = []
  await page.route('**/world.openfoodfacts.org/**', (r) => { asked.push(r.request().url()); return r.fulfill({ json: { product: { product_name: 'Oat bites', nutriments: { 'energy-kcal_100g': 400, proteins_100g: 12, carbohydrates_100g: 60, fat_100g: 11 } } } }) })
  const photo = Buffer.from(await packPhoto(page, '3017620422003'), 'base64')
  await page.getByLabel('Choose a picture', { exact: true }).setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: photo })
  await expect(page.getByRole('dialog', { name: 'Oat bites' })).toBeVisible({ timeout: 20000 })
  expect(asked).toHaveLength(1)
  expect(asked[0]).toContain('/3017620422003?')
})

test('a shake from the store is scanned, counts as the shake of today, and is one tap the next time', async ({ page }) => {
  await open(page, '/eat?part=shakes', {})
  await page.route('**/world.openfoodfacts.org/**', (r) => r.fulfill({ json: { product: { product_name: 'Vanilla nutrition shake', serving_size: '1 bottle (237 ml)', serving_quantity: 237, nutriments: { 'energy-kcal_100g': 93, proteins_100g: 3.8, carbohydrates_100g: 14, fat_100g: 2.5 } } } }) )
  await page.getByRole('button', { name: 'Log already made shake' }).click()
  await fits(page)
  await page.getByLabel('Or type the number under the bars').fill('3017620422003')
  await page.getByRole('button', { name: 'Look it up' }).click()
  const got = page.getByRole('dialog', { name: 'Vanilla nutrition shake' })
  await expect(got.getByText('220 kcal, 9 g protein')).toBeVisible()
  await fits(page)
  await got.getByRole('button', { name: 'I drank this' }).click()
  await expect(page.getByRole('heading', { name: "Today's shake: Vanilla nutrition shake" })).toBeVisible()
  await page.getByRole('button', { name: 'Log already made shake' }).click()
  await page.getByRole('button', { name: 'Log Vanilla nutrition shake again' }).click()
  await page.goto('/#/eat')
  await expect(page.getByRole('checkbox', { name: /^Shake: Vanilla nutrition shake/ })).toHaveAttribute('aria-checked', 'true')
  const day = Object.values((await saved(page)).food.days)[0] as { log: { kind: string; kcal: number }[] }
  expect(day.log.map((x) => [x.kind, x.kcal])).toEqual([['shake', 220], ['shake', 220]])
  await expect(page.getByRole('region', { name: 'Drink it again' })).toHaveCount(0)
})
test('under 14 a strong protein shake asks for a parent, and no numbers show', async ({ page }) => {
  await open(page, '/shake', { profile: { ...person, age: 13 } })
  await page.route('**/world.openfoodfacts.org/**', (r) => r.fulfill({ json: { product: { product_name: 'Chocolate protein shake', product_quantity: 414, nutriments: { 'energy-kcal_100g': 57, proteins_100g: 10, carbohydrates_100g: 3, fat_100g: 1 } } } }))
  await page.getByRole('button', { name: 'Log already made shake' }).click()
  await page.getByLabel('Or type the number under the bars').fill('3017620422003')
  await page.getByRole('button', { name: 'Look it up' }).click()
  const got = page.getByRole('dialog', { name: 'Chocolate protein shake' })
  await expect(got.getByText('ask a parent first')).toBeVisible()
  await expect(got.getByRole('button', { name: 'I drank this' })).toHaveCount(0); await expect(got.getByText(/kcal/)).toHaveCount(0)
  await fits(page)
})

test('under 18 powder on a food counts for the day, and the next shake gets none', async ({ page }) => {
  const smoothie = { id: 'a1', name: 'Smoothie', kind: 'food', at: 1, kcal: 0, protein: 0, piece: { of: 'Smoothie', one: 'serving', n: 1, kcal: 0, protein: 0 } }
  await open(page, '/snacks', { profile: { ...person, age: 16, teenPowder: true }, food: { days: { '2026-12-21': { meals: {}, log: [smoothie] } } } })
  await page.getByRole('button', { name: 'Toppings and add-ons for Smoothie' }).click()
  const sheet = page.getByRole('dialog', { name: 'Smoothie' }), whey = sheet.getByRole('button', { name: 'Whey protein powder', exact: true })
  await whey.click()
  await expect(whey).toHaveCount(0); await expect(sheet.getByText('more protein powder than your limit')).toHaveCount(0)
  await sheet.getByRole('button', { name: 'How much Whey protein powder' }).click()
  await sheet.getByRole('textbox').first().fill('3')
  await expect(sheet.getByText('This is more protein powder than your limit for today. Two scoops a day')).toBeVisible()
  await expect(sheet.getByText(/kcal/)).toHaveCount(0); await fits(page)
  // the tick on Plan makes the shake without powder
  await page.goto('/#/plan')
  await page.getByRole('checkbox', { name: /^Shake: / }).click()
  const log = (Object.values((await saved(page)).food.days)[0] as { log: { kind: string; powder?: number; adds?: { powder?: number }[] }[] }).log
  expect(log[0].adds![0].powder).toBe(3); expect(log[1].kind).toBe('shake'); expect(log[1].powder ?? 0).toBe(0)
})
test('a tub of any brand counts after a scan, and says when it is too much', async ({ page }) => {
  await open(page, '/scan', { profile: { ...person, age: 16 }, food: { days: { '2026-12-21': { meals: {}, log: [{ id: 'a1', name: 'Mine', kind: 'shake', at: 1, kcal: 0, protein: 0, powder: 2 }] } } } })
  await page.route('**/world.openfoodfacts.org/**', (r) => r.fulfill({ json: { product: { product_name: 'Double Rich Chocolate', brands: 'Acme', serving_size: '1 scoop (32 g)', serving_quantity: 32, nutriments: { 'energy-kcal_100g': 390, proteins_100g: 76, carbohydrates_100g: 8, fat_100g: 4 } } } }))
  await page.getByLabel('Or type the number under the bars').fill('3017620422003')
  await page.getByRole('button', { name: 'Look it up' }).click()
  await expect(page.getByText('This is more protein powder than your limit for today.')).toBeVisible()
  await page.getByRole('button', { name: 'I ate this' }).click()
  const log = (Object.values((await saved(page)).food.days)[0] as { log: { powder?: number }[] }).log
  expect(log.map((x) => x.powder)).toEqual([2, 1])
})

test('from 14 protein powder goes into a shake with one tap, under 14 a parent says OK first', async ({ page }) => {
  await open(page, '/shake', { profile: { ...person, age: 15 } })
  await page.getByRole('button', { name: 'Whey protein', exact: true }).click()
  await expect(page.getByText('Two scoops a day is the most at your age')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Whey protein' })).toBeVisible()
  await fits(page)
  const s = await saved(page)
  expect(s.food.draft.amounts.whey).toBe(1); expect(s.food.favs).toHaveLength(0)
  await page.getByRole('button', { name: 'I drank this' }).click()
  const again = async () => { await page.getByRole('list', { name: 'Your shakes' }).getByRole('button').first().click(); await page.getByRole('button', { name: 'Same, I drank this' }).click() }
  await again()
  await expect(page.getByText('2 shakes today')).toBeVisible()
  await expect(page.getByText(/Logged with (less|no) powder/)).toHaveCount(0) // two shakes with one scoop each are fine
  await again()
  await expect(page.getByText('Logged with no powder, because you had 2 scoops today.')).toBeVisible()
  const day = Object.values((await saved(page)).food.days)[0] as { log: { powder?: number }[] }
  expect(day.log.map((x) => x.powder ?? 0)).toEqual([1, 1, 0])
  // using it in a shake is a yes, so the Eat tab does not ask
  await page.goto('/#/eat?part=shakes')
  await expect(page.getByRole('heading', { name: /^Today's shake/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Do you use protein powder?' })).toHaveCount(0)
})
for (const [answer, value] of [['Yes', true], ['No', false]] as const) test(`${answer} takes the protein powder question away for good, and Settings changes it both ways`, async ({ page }) => {
  const ask = page.getByRole('heading', { name: 'Do you use protein powder?' }), shake = page.getByRole('heading', { name: /^Today's shake/ })
  await open(page, '/eat?part=shakes', { profile: { ...person, age: 15 } })
  await expect(ask).toBeVisible(); await fits(page)
  await page.getByRole('button', { name: answer, exact: true }).click()
  await expect(ask).toHaveCount(0)
  await page.reload()
  await expect(shake).toBeVisible(); await expect(ask).toHaveCount(0)
  expect((await saved(page)).profile.teenPowder).toBe(value)
  await page.goto('/#/more?part=plan')
  const group = page.getByRole('group', { name: 'Protein powder' }), use = group.getByRole('button', { name: 'I use it' }), not = group.getByRole('button', { name: 'I do not use it' })
  await expect(value ? use : not).toHaveAttribute('aria-pressed', 'true')
  for (const [b, v] of [[not, false], [use, true], [not, false]] as const) { await b.click(); await expect(b).toHaveAttribute('aria-pressed', 'true'); expect((await saved(page)).profile.teenPowder).toBe(v) }
  await expect(page.getByText('Two scoops a day is the most at your age')).toBeVisible(); await fits(page)
  await page.goto('/#/eat?part=shakes')
  await expect(shake).toBeVisible(); await expect(ask).toHaveCount(0) // a changed answer never brings the question back
})
test('under 14 the parent step stays for protein powder', async ({ page }) => {
  await open(page, '/eat?part=shakes', { profile: { ...person, age: 13 } })
  await page.getByRole('button', { name: 'Yes', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Turn it on' })).toBeDisabled()
  await page.getByLabel('None of these is true for me').check()
  await page.getByLabel('My parent or guardian says it is OK.').check()
  await page.getByRole('button', { name: 'Turn it on' }).click()
  await expect(page.getByRole('heading', { name: 'Food comes first' })).toHaveCount(0); await expect(page.getByRole('heading', { name: 'Do you use protein powder?' })).toHaveCount(0)
  expect((await saved(page)).profile.teenPowder).toBe(true)
  // stopped, then started again in Settings: the parent step comes back
  await page.goto('/#/more?part=plan')
  await expect(page.getByText('One scoop a day is the most at your age')).toBeVisible()
  await page.getByRole('button', { name: 'I do not use it' }).click()
  await page.getByRole('button', { name: 'I use it', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Turn it on' })).toBeDisabled()
  expect((await saved(page)).profile.teenPowder).toBe(false)
})

test('all maxes are in one place: type them in, then put in a better one', async ({ page }) => {
  await open(page, '/workout', {})
  await page.getByRole('link', { name: 'Maxes' }).first().click()
  await page.getByRole('button', { name: /^Barbell bench press/i }).click()
  await page.getByLabel('Weight for 1 rep in lb').fill('200')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('button', { name: /squat.*Type your max/i }).first()).toHaveAttribute('aria-expanded', 'true') // the next empty one is ready
  await expect(page.getByRole('button', { name: /^Power clean/ })).toBeVisible(); await expect(page.getByRole('button', { name: /machine|leg press/i })).toHaveCount(0)
  const bench = page.getByRole('button', { name: /^Barbell bench press.*Your max.*200 lb/i })
  await expect(bench).toBeVisible()
  await fits(page)
  await bench.click()
  await page.getByLabel('Weight for 1 rep in lb').fill('210')
  await page.getByRole('button', { name: 'Save new max' }).click()
  await expect(page.getByRole('button', { name: /^Barbell bench press.*210 lb/i })).toHaveAttribute('aria-expanded', 'false')
  const s = await saved(page)
  expect(s.maxes['bench-press'].kg).toBeCloseTo(95.25, 1); expect(s.typedMax).toHaveLength(2)
})

/** A made-up label on a pack, photographed sideways and a little crooked. */
const labelPhoto = (page: Page) => page.evaluate(() => {
  const v = document.createElement('canvas'); v.width = 2400; v.height = 3200
  const x = v.getContext('2d')!
  x.fillStyle = '#6f7f8f'; x.fillRect(0, 0, 2400, 3200)
  x.translate(1200, 1600); x.rotate(Math.PI / 2 + 0.06); x.fillStyle = '#f7f5ef'; x.fillRect(-1250, -900, 2500, 1800); x.fillStyle = '#161616'
  const rows = [['Nutrition Facts', '', 110], ['Serving size', '2 scoops (62g)', 74], ['Calories', '240', 120], ['Total Fat 3g', '4%', 74], ['Saturated Fat 1.5g', '8%', 74], ['Sodium 160mg', '7%', 74], ['Total Carbohydrate 6g', '2%', 74], ['Total Sugars 2g', '', 74], ['Protein 48g', '96%', 74]] as const
  let y = -720
  for (const [a, b, h] of rows) { x.font = `bold ${h}px sans-serif`; x.textAlign = 'left'; x.fillText(a, -760, y); x.textAlign = 'right'; x.fillText(b, 760, y); x.fillRect(-760, y + 34, 1520, 5); y += h + 78 }
  return v.toDataURL('image/jpeg', 0.85).split(',')[1]
})
test('a picture of the nutrition facts fills in the numbers', async ({ page }) => {
  await open(page, '/scan', {})
  const photo = Buffer.from(await labelPhoto(page), 'base64'), old: string[] = []
  page.on('worker', (w) => { if (w.url().includes('/ocr/')) old.push(w.url()) })
  await page.getByLabel('Choose a picture', { exact: true }).setInputFiles({ name: 'label.jpg', mimeType: 'image/jpeg', buffer: photo })
  await expect(page.getByRole('textbox', { name: /^Calories/ })).toHaveValue('240', { timeout: 60000 })
  await expect(page.getByRole('textbox', { name: /^Protein/ })).toHaveValue('48')
  expect(old).toEqual([]) // the good reader did it, not the old one
  await fits(page)
})

test('a form check reads the video on the phone and sends nothing', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright has no video support in WebKit on Linux. TESTING.md covers it on a real iPhone.')
  test.setTimeout(90000)
  const out: string[] = []
  page.on('request', (r) => { if (!/^(http:\/\/localhost|blob:|data:)/.test(r.url())) out.push(r.url()) })
  await open(page, '/form/bodyweight-squat', {})
  await fits(page)
  await page.getByLabel('Pick a video').setInputFiles('public/demos/bodyweight-squat.webm')
  await expect(page.getByRole('button', { name: /again/i }).first()).toBeVisible({ timeout: 75000 })
  await fits(page)
  expect(out).toEqual([])
})

test('a mistake in a workout can be fixed, and a logged one counts this week', async ({ page }) => {
  const sets = [1, 2, 3].map(() => ({ reps: 8, kg: 61.235, at: 1000 }))
  await open(page, '/history', { sessions: { '2026-12-21': { date: '2026-12-21', focus: 'Upper', deload: false, startedAt: 1, finishedAt: 2, exercises: [{ exId: 'bench-press', range: [6, 10], target: { kg: 61.235, reps: 8 }, plan: sets.map(() => ({ reps: 8, kg: 61.235, kind: 'work' })), first: false, sets }] } } })
  await expect(page.getByText('1 workout this week')).toBeVisible()
  await page.getByRole('button', { name: /^Upper workout/ }).click()
  const weight = page.getByRole('textbox', { name: 'Bench press set 1: weight' })
  await weight.fill('145')
  await weight.press('Enter')
  await page.getByRole('textbox', { name: 'Search an exercise to add' }).fill('lat pulldown')
  await page.getByRole('button', { name: 'Lat pulldown', exact: true }).click()
  await expect(page.getByRole('group', { name: 'Lat pulldown', exact: true })).toContainText('Not in the plan')
  await fits(page)
  // it was yesterday, which is last week
  await page.getByLabel('Which day?').fill('2026-12-20')
  await page.getByRole('button', { name: /^Move it to/ }).click()
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page.getByText('0 workouts this week')).toBeVisible()
  const s = (await saved(page)).sessions['2026-12-20']
  expect(Math.round(s.exercises[0].sets[0].kg * 2.20462)).toBe(145)
  expect(s.exercises[1].exId).toBe('lat-pulldown')
  // one they did on their own counts, and can be changed too
  await page.getByRole('button', { name: 'Log a workout I did' }).click()
  await page.getByRole('button', { name: 'Upper', exact: true }).click()
  await page.getByRole('button', { name: /^Okay/ }).click()
  await page.getByRole('button', { name: /^Yes, mark it done/ }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('1 workout this week')).toBeVisible()
  await page.getByRole('button', { name: /^Lifting \(Upper\)/ }).click()
  await page.getByRole('button', { name: 'Lower', exact: true }).click()
  await page.getByRole('button', { name: 'Save the change' }).click()
  await expect(page.getByRole('button', { name: /^Lifting \(Lower\)/ })).toBeVisible()
  await page.goto('/#/plan')
  await expect(page.getByRole('img', { name: /^Workouts: 1 of/ })).toBeVisible()
})

test('settings save, and every page fits the screen', async ({ page }) => {
  await open(page, '/more?part=look', {})
  await page.getByRole('button', { name: 'Light', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  for (const path of ['/plan', '/workout', '/eat', '/ahead', '/family', '/progress', '/help', '/more', '/more?part=plan', '/more?part=workouts', '/more?part=look', '/more?part=reminders', '/more?part=data', '/more?part=help', '/checkin', '/mine', '/log', '/scan', '/exercises', '/body', '/credits', '/recipes', '/meals', '/snacks', '/form', '/scale', '/code', '/sport', '/results', '/full-plan', '/history', '/more']) {
    await page.goto(`/#${path}`)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await fits(page)
  }
})

test('opens with no internet after the first visit', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright cannot go offline with a service worker in WebKit. TESTING.md covers it on a real iPhone.')
  await page.goto('/')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await expect.poll(() => page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).length))).reduce((a, b) => a + b, 0)), { timeout: 20000 }).toBeGreaterThan(20)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
})

test("what's new is shown once after an update", async ({ page }) => {
  await open(page, '/plan', { help: { asked: 'no', tips: TIPS } })
  const card = page.getByRole('region', { name: "What's new" })
  await expect(card.getByRole('heading', { name: /^Update \d+: / })).toBeVisible()
  await fits(page)
  await card.getByRole('button', { name: 'Got it' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Hey Sam' })).toBeVisible()
  await expect(card).toHaveCount(0)
})

/** The test tool's own scripts count as a tap in Chromium. Real phones have none when the app has just opened. */
const noTapYet = (page: Page) => page.addInitScript(() => Object.defineProperty(navigator, 'userActivation', { value: { isActive: false } }))

test.describe('with a pretend Google', () => {
// once the service worker runs, Safari fetches past page.route and would load the real Google
test.use({ serviceWorkers: 'block' })

for (const calendar of ['google', 'apple', 'none', undefined] as const) test(`the Google button is on My calendar and in Settings, with calendar answer ${calendar}`, async ({ page }) => {
  await page.route('https://accounts.google.com/gsi/client', (r) => r.fulfill({ contentType: 'text/javascript', body: "window.deny=true;window.google={accounts:{oauth2:{initTokenClient:(c)=>({requestAccessToken(){window.deny?c.error_callback({type:'popup_closed'}):c.callback({access_token:'t'})}})}}}" }))
  let n = 0
  await page.route('https://www.googleapis.com/**', (r) => r.fulfill({ json: r.request().method() === 'GET' ? { items: [] } : { id: r.request().url().endsWith('/calendars') ? 'ours' : `e${++n}` } }))
  await open(page, '/more?part=reminders', { profile: { ...person, age: 14, calendar } })
  await unfold(page, 'Phone and calendar')
  const go = page.getByRole('button', { name: 'Connect Google Calendar' })
  await expect(go).toBeVisible()
  await page.goto('/#/calendar')
  await go.click()
  await expect(page.getByText('Google sign-in was closed or not allowed.')).toBeVisible()
  expect((await saved(page)).profile.calendar).toBe(calendar) // nothing changes until it works
  await fits(page)
  await page.evaluate(() => { (window as unknown as { deny: boolean }).deny = false })
  await go.click()
  await expect(page.getByText('Connected. Your workouts and food plan are in a calendar named Muscle App.')).toBeVisible()
  await expect(go).toHaveCount(0)
  expect(await saved(page)).toMatchObject({ profile: { calendar: 'google' }, planner: { autoCal: true, gcal: 'ours' } })
})

test('one yes, and the week goes in Google Calendar without a button', async ({ page }) => {
  const calls: string[] = []; let n = 0, made = 0
  await noTapYet(page)
  // a pretend Google: nothing leaves this computer
  await page.route('https://accounts.google.com/gsi/client', (r) => r.fulfill({ contentType: 'text/javascript', body: "window.signins=0;window.google={accounts:{oauth2:{initTokenClient:(c)=>({requestAccessToken(){window.signins++;window.deny?c.error_callback({type:'popup_closed'}):c.callback({access_token:'t'})}})}}}" }))
  await page.route('https://www.googleapis.com/**', (r) => {
    const m = r.request().method(), u = r.request().url()
    if (u.endsWith('/calendars')) { made++; return r.fulfill({ json: { id: 'ours' } }) }
    expect(u).toContain('/calendars/ours/')
    // the food plan is counted on its own: 7 whole days
    if (m !== 'GET') calls.push(r.request().postDataJSON()?.start?.date ? 'food' : m)
    return m === 'DELETE' ? r.fulfill({ status: 204 }) : r.fulfill({ json: m === 'GET' ? { items: [] } : { id: u.split('/events/')[1] ?? `e${++n}` } })
  })
  const quiet = page.getByText('Your Muscle App calendar is up to date in Google Calendar.')
  await open(page, '/more?part=reminders', { profile: { ...person, calendar: 'google' } })
  await unfold(page, 'Phone and calendar')
  // the yes itself saves this week and next week
  await page.getByLabel('Keep my Muscle App calendar in Google Calendar up to date').check()
  await expect(page.getByText('8 workouts added to your Google Calendar.')).toBeVisible()
  await expect(page.getByRole('button', { name: /Only add this week/ })).toHaveCount(0)
  await fits(page)
  expect(calls.splice(0)).toEqual([...Array(8).fill('POST'), ...Array(7).fill('food')])
  calls.push(...Array(8).fill('POST'))
  // looking at the plan adds nothing twice and shows no button
  await page.goto('/#/plan')
  await expect(quiet).toBeVisible()
  await expect(page.getByRole('button', { name: /(Add|Update).* my (Google )?Calendar/i })).toHaveCount(0)
  await page.waitForTimeout(500)
  expect(calls).toHaveLength(8)
  // opened again later: signed out and the usual time changed, so the next tap moves all 8
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('muscle-app')!); s.state.prefs = { ...s.state.prefs, startTime: '19:00' }; localStorage.setItem('muscle-app', JSON.stringify(s)) })
  await page.reload()
  await expect(page.getByText('Your next tap here saves it')).toBeVisible()
  await page.waitForTimeout(500)
  expect(calls).toHaveLength(8)
  await page.getByRole('button', { name: 'Next week' }).click()
  await expect(quiet).toBeVisible()
  expect(calls.slice(8)).toEqual(Array(8).fill('PATCH'))
  expect(await page.evaluate(() => (window as any).signins)).toBe(1)
  // the Sunday plan too, once
  await page.goto('/#/checkin')
  await page.getByRole('button', { name: 'Use this plan for next week' }).click()
  await page.getByRole('button', { name: 'Skip meals this week' }).click() // the meals of that week come next
  await expect(page).toHaveURL(/plan/)
  await expect(quiet).toBeVisible()
  await page.waitForTimeout(500)
  expect(calls.slice(16)).toEqual(Array(4).fill('PATCH'))
  expect(made).toBe(1)
})

test('a closed Google sign-in asks once, then waits', async ({ page }) => {
  await noTapYet(page)
  await page.route('https://accounts.google.com/gsi/client', (r) => r.fulfill({ contentType: 'text/javascript', body: "window.signins=0;window.google={accounts:{oauth2:{initTokenClient:(c)=>({requestAccessToken(){window.signins++;c.error_callback({type:'popup_closed'})}})}}}" }))
  await open(page, '/plan', { profile: { ...person, calendar: 'google' }, planner: { times: {}, slots: {}, asked: {}, autoCal: true } })
  await expect(page.getByText('Your next tap here saves it')).toBeVisible()
  await page.getByRole('button', { name: 'Next week' }).click()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await page.getByRole('button', { name: 'This week' }).click()
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => (window as any).signins)).toBe(1)
})

test('free times from the calendar, at the time of day they like, or their own time', async ({ page }) => {
  // busy every day from 7:30 to 9:30 in the morning
  await open(page, '/checkin', { profile: { ...person, calendar: 'google' } })
  const likes = page.getByRole('group', { name: 'When do you like to work out?' }), chip = (name: string) => likes.getByRole('button', { name })
  const times = page.getByLabel(/^Start time on/)
  await expect(chip("Don't care")).toHaveAttribute('aria-pressed', 'true')
  await chip('Morning').click()
  await expect(chip("Don't care")).toHaveAttribute('aria-pressed', 'false')
  await expect(times.first()).toHaveValue('08:00')
  await page.getByRole('button', { name: 'Add or import my events' }).click()
  await page.getByRole('button', { name: 'Add an event' }).click()
  await page.getByLabel('What is it?').fill('Work')
  await page.getByRole('button', { name: 'Every week' }).click()
  for (const d of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) { const c = page.getByRole('group', { name: 'On which days' }).getByRole('button', { name: d }); if ((await c.getAttribute('aria-pressed')) === 'false') await c.click() }
  await page.getByLabel('Starts', { exact: true }).fill('07:30')
  await page.getByLabel('Ends', { exact: true }).fill('09:30')
  await fits(page)
  await page.getByRole('dialog', { name: 'Add an event' }).getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(times.first()).toHaveValue('09:30')
  const free = page.getByRole('group', { name: /^Free times for/ }).first()
  await free.getByRole('button').last().click()
  await expect(times.first()).not.toHaveValue('09:30')
  const picked = await times.first().inputValue()
  await times.nth(1).fill('20:15')
  await fits(page)
  await page.getByRole('button', { name: 'Use this plan for next week' }).click()
  await page.getByRole('button', { name: 'Skip meals this week' }).click() // the meals of that week come next
  await expect(page).toHaveURL(/plan/)
  const s = await saved(page), own = Object.values(s.planner.slots as Record<string, { start: string }>).map((x) => x.start)
  expect(own.slice(0, 2)).toEqual([picked, '20:15'])
  expect(s.profile.trainTimes).toEqual(['morning'])
  // ticking the last one off means any time again
  await page.goto('/#/quiz?edit=trainTimes')
  await page.getByRole('button', { name: /Don't care/ }).click()
  await expect(page.getByRole('button', { name: /Morning/ })).toHaveAttribute('aria-pressed', 'false')
})
})

test('a football player makes the full plan, adds a 40-yard dash and undoes it', async ({ page }) => {
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('muscle-app')!).state)
  await open(page, '/full-plan', { profile: { ...person, level: 'intermediate', sex: 'male' } })
  const make = page.getByRole('button', { name: 'Make my plan', exact: true })
  await page.getByRole('group', { name: 'Is it for a sport?' }).getByRole('button', { name: 'Yes' }).click()
  await expect(make).toBeDisabled()
  await page.getByRole('button', { name: /^Team sports/ }).click()
  await page.getByRole('button', { name: 'Football', exact: true }).click()
  await page.getByRole('button', { name: /^Inside linebacker/ }).click()
  await page.getByRole('button', { name: 'Off season' }).click()
  const d = new Date(Date.now() + 100 * 864e5).toISOString().slice(0, 10)
  await page.getByLabel(/first game/).fill(d)
  await fits(page)
  await make.click()
  await expect(page.getByText('This would be your plan')).toBeVisible()
  for (const t of ['Off season', 'Getting ready', 'In season']) await expect(page.getByRole('button', { name: new RegExp(`^${t}`) })).toBeVisible()
  await fits(page)
  const days = (await read()).profile.days
  await page.getByRole('button', { name: 'Use this plan' }).first().click()
  await expect(page.getByText('Your workouts and food follow this now.')).toBeVisible()
  let s = await read()
  expect(s.profile.sport).toMatchObject({ id: 'football', pos: 'ilb', on: true, season: 'off', turn: d })
  expect(s.profile.days).toEqual(days)
  await page.getByRole('button', { name: 'Undo' }).click()
  s = await read()
  expect(s.profile.sport ?? null).toBeNull(); expect(s.fullPlan).toBeUndefined()

  await page.goto('/#/results')
  await page.getByRole('button', { name: 'Add a result', exact: true }).click()
  await page.getByRole('button', { name: '40-yard dash', exact: true }).click()
  await page.getByLabel(/Your result/).fill('5.10')
  await fits(page)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  // the next test is ready, and one tap ends it
  await page.getByRole('button', { name: "I'm done" }).click()
  await expect(page.getByText('5.10 s').first()).toBeVisible()
  await fits(page)
})

test('a runner adds a stopwatch time, sees what to put first and says yes', async ({ page }) => {
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('muscle-app')!).state)
  await open(page, '/results', { profile: { ...person, age: 16, sex: 'male', focus: 'both', level: 'intermediate', sport: { id: 'track', pos: 'sprint', on: false, season: 'off' } } })
  for (const t of ['100 meters', '200 meters', '400 meters']) await expect(page.getByRole('heading', { name: t, exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Add a result for 100 meters' }).click()
  await expect(page.getByRole('group', { name: 'How was it timed?' }).getByRole('button', { name: 'Lasers' }).or(page.getByRole('radio', { name: 'Lasers' })).first()).toBeVisible()
  await page.getByLabel(/Your result/).fill('12.40')
  await fits(page)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText(/Your times say/)).toContainText('speed first')
  await expect(page.getByText('100 meters: 12.40 s (stopwatch)')).toBeVisible()
  const days = (await read()).profile.days
  await page.getByRole('button', { name: /^Speed first/ }).click()
  await expect(page.getByText('Your week would be')).toBeVisible()
  await fits(page)
  expect((await read()).profile.sport.lead).toBeUndefined()
  await page.getByRole('button', { name: 'Yes, put speed first' }).click()
  await expect(page.getByText('Your week now')).toBeVisible()
  const s = await read()
  expect(s.profile.sport).toMatchObject({ lead: 'speed', on: true }); expect(s.profile.days).toEqual(days)
})

test('a sport that is not in the list can be typed, found or asked for', async ({ page }) => {
  await open(page, '/sport', { profile: person })
  await page.getByRole('button', { name: 'Another sport' }).click()
  const name = page.getByLabel('What other sport do you do?')
  await name.fill('Softball')
  await expect(page.getByRole('button', { name: 'Use Softball' })).toBeVisible()
  await name.fill('Quidditch')
  await page.getByRole('button', { name: /^Strength and contact/ }).click()
  await fits(page)
  await page.getByRole('button', { name: 'Show me what I need' }).click()
  await page.getByRole('button', { name: 'Ask for Quidditch' }).click()
  await page.getByRole('link', { name: 'Share my note' }).click()
  await expect(page.getByText('Please add this sport: Quidditch')).toBeVisible()
  await fits(page)
})

for (const [who, state] of Object.entries({ 'under 18': { profile: { ...person, age: 15, goal: 'max' as const } }, 'with numbers hidden': { profile: person, food: { hideNumbers: true } } }))
test(`${who} no page shows calories to reach`, async ({ page }) => {
  await open(page, '/plan', state)
  await page.getByRole('button', { name: 'See your day' }).click()
  const day = page.getByRole('dialog', { name: 'Your day' })
  await expect(day.getByRole('heading', { name: 'Eating today' })).toBeVisible()
  await expect(day).not.toContainText(/kcal|calories|\d g protein/i)
  await day.getByRole('button', { name: 'Close' }).first().click()
  await page.getByRole('button', { name: /^How are you today/ }).click()
  await page.getByRole('button', { name: "I'm spent today" }).click()
  await expect(page.locator('main')).not.toContainText(/kcal|calories|\d g protein/i)
  for (const path of ['/eat', '/ahead', '/plans', '/checkin', '/progress', '/scale', '/workout']) { await page.goto(`/#${path}`); await expect(page.locator('h1').first()).toBeVisible(); await expect(page.locator('main')).not.toContainText(/\d kcal|calories a day/i) }
})

test('a young cheerleader finds cheer, picks flyer and sees care instead of a size', async ({ page }) => {
  await open(page, '/sport', { profile: { ...person, age: 15, focus: 'both', sport: { id: 'cheer', pos: 'fly', on: true, season: 'in' } } })
  await page.getByRole('button', { name: 'Pick my sport' }).click()
  await page.getByLabel('Find your sport or position').fill('competitive ch')
  await page.getByRole('group', { name: 'Sports we found' }).getByRole('button', { name: /^Cheer/ }).click()
  await expect(page.getByText('Which one do you do?').or(page.getByText('What position do you play?'))).toBeVisible()
  await page.getByRole('button', { name: /^Flyer/ }).click()
  await fits(page)
  await page.getByRole('button', { name: 'Show me what I need' }).click()
  await page.getByRole('button', { name: 'Off season' }).click()
  await expect(page.getByLabel(/first competition/)).toBeVisible()
  await expect(page.getByText('Flexibility', { exact: true })).toBeVisible()
  await expect(page.getByText(/Nobody has to get smaller/)).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/kcal|\d+ (lb|kg)/i)
  await fits(page)
})

test('a young kicker sees a kicking limit, flexibility and leg work', async ({ page }) => {
  await open(page, '/sport', { profile: { ...person, age: 16, focus: 'both', level: 'intermediate', sport: { id: 'football', pos: 'k', on: false, season: 'off' } } })
  await expect(page.getByText('Leg exercises get an extra set.')).toBeVisible()
  await expect(page.getByText('3 days a week, at most 40 balls a day', { exact: true })).toBeVisible()
  await expect(page.getByText('Flexible hips', { exact: true })).toBeVisible()
  await fits(page)
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true })
  await page.getByRole('button', { name: 'Yes, build them for my sport' }).click()
  await expect(page.getByText('leg exercises get 4 sets')).toBeVisible()
})

test('under 18 the full plan shows no weight or calories to reach', async ({ page }) => {
  await open(page, '/full-plan', { profile: { ...person, age: 15, level: 'intermediate', sport: { id: 'soccer', pos: 'cm', on: true, season: 'in' } }, fullPlan: { since: '2026-12-01', kg: 60 } })
  await expect(page.getByText('look at your growth chart')).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/kcal|calories|you weighed|would weigh/)
  await fits(page)
})

test('one tap at the top of Plan or Workout switches the season, and the workout follows', async ({ page }) => {
  await open(page, '/plan', { profile: { ...person, sport: { id: 'soccer', pos: 'cm', on: true } } })
  const inn = page.getByRole('button', { name: 'In season', exact: true }), off = page.getByRole('button', { name: 'Off season', exact: true })
  await expect(page.getByText('Are you in season right now?')).toBeInViewport()
  await expect(off).toBeInViewport()
  await inn.click()
  await expect(inn).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Are you in season right now?')).toHaveCount(0)
  await fits(page)
  await page.goto('/#/workout')
  await expect(off).toBeInViewport()
  const main = page.locator('main'), short = await main.innerText()
  await off.click()
  await expect(page.getByText('Back to full workouts, same days.')).toBeVisible()
  await expect.poll(() => main.innerText()).not.toBe(short)
  await fits(page)
  expect((await saved(page)).profile.sport).toMatchObject({ season: 'off' })
  await inn.click()
  await page.goto('/#/sport')
  await expect(page.getByText('Practices and games', { exact: true })).toBeVisible()
  await fits(page)
})

test('a sleep schedule from work, practice and the calendar', async ({ page }) => {
  await open(page, '/sleep', { profile: { ...person, calendar: 'google' } })
  await page.getByRole('button', { name: 'Add a time' }).click()
  await page.getByRole('button', { name: 'Work', exact: true }).click()
  for (const d of ['Sat', 'Sun']) await page.getByRole('button', { name: d, exact: true }).click()
  await page.getByLabel('Starts at').fill('07:00')
  await fits(page)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('button', { name: /Work, 7 AM.*Every day/ })).toBeVisible()
  await expect(page.getByText('Work starts at 7 AM.').first()).toBeVisible()
  // the day after tomorrow starts at 5 AM
  await page.getByRole('button', { name: 'Add or import my events' }).click()
  await page.getByRole('button', { name: 'Add an event' }).click()
  await page.getByLabel('What is it?').fill('Early flight')
  await page.getByLabel('Day', { exact: true }).fill(await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 2); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }))
  await page.getByLabel('Starts', { exact: true }).fill('05:00')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByText('1 night changes because of your calendar.')).toBeVisible()
  await page.getByRole('button', { name: 'Make 6 AM my wake time' }).click()
  await fits(page)
  const planner = await page.evaluate(() => JSON.parse(localStorage.getItem('muscle-app')!).state.planner)
  expect(planner.starts[0]).toMatchObject({ kind: 'work', days: [0, 1, 2, 3, 4, 5, 6], start: '07:00', ready: 60 })
  expect(planner.times.wake).toBe('06:00')
})

test('school with practice before it and a late game', async ({ page }) => {
  await open(page, '/sleep', { profile: { ...person, age: 15 } })
  const b = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  await b('Add a time').click()
  await b('School').click()
  await b("I don't know when school starts").click()
  await page.getByLabel('Your school or district, and the town').fill('Oak High, Springfield')
  await expect(page.getByRole('link', { name: "Search for my school's times" })).toHaveAttribute('href', /google\.com\/search\?q=Oak%20High%2C%20Springfield%20bell/)
  await page.getByLabel('Or use the usual time in your state').selectOption('Texas')
  await b('Use 8:05 AM for now').click()
  await expect(page.getByLabel('Starts at')).toHaveValue('08:05')
  await fits(page)
  await b('Save').click()
  await expect(page.getByText('Do you have a sport before or after school?')).toBeVisible()
  await b('Before school').click()
  await page.getByLabel('Starts at').fill('18:00')
  await expect(page.getByText('That is not before school. Check AM and PM.')).toBeVisible()
  await page.getByLabel('Starts at').fill('06:00')
  await b('Save').click()
  await expect(page.getByText('Before-school sport starts at 6 AM.').first()).toBeVisible()
  await b('Game').click()
  await page.getByLabel('Which day?').fill('2026-12-22')
  await page.getByLabel('Starts at').fill('20:00')
  await expect(page.getByText('Add when it ends')).toBeVisible()
  await page.getByLabel(/^Ends at/).fill('22:30')
  await fits(page)
  await b('Save').click()
  await b('That is all').click()
  await expect(page.getByText('Game ends at 10:30 PM.')).toBeVisible()
  await fits(page)
  const { starts } = (await saved(page)).planner
  expect(starts.map((s: { kind: string; when?: string }) => s.when ?? s.kind)).toEqual(['school', 'before', 'game'])
  expect(starts[0]).toMatchObject({ guess: true, start: '08:05' })
})

test('the health check comes before the first workout, and one tick means asking a doctor first', async ({ page }) => {
  await open(page, '/workout', { health: undefined })
  await listView(page)
  await expect(page.getByRole('heading', { name: 'Is any of this true for you?' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled()
  await page.getByRole('checkbox', { name: /An injury/ }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: 'Talk to your doctor first', level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'I will ask my doctor first' }).click()
  // the page stays usable, and starting asks again
  await expect(page.getByRole('heading', { name: 'Talk to your doctor first' })).toBeVisible()
  await listView(page)
  await expect(page.getByRole('dialog', { name: 'Health check' })).toBeVisible()
  await page.getByRole('dialog', { name: 'Health check' }).getByRole('button', { name: 'My doctor said it is OK' }).click()
  await expect(page.getByRole('dialog', { name: 'Health check' })).toHaveCount(0)
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('muscle-app')!).state.health)
  expect(Object.keys(saved).sort()).toEqual(['at', 'ok', 'see'])
  await page.goto('/#/safety')
  await expect(page.getByRole('heading', { name: 'Not medical advice' })).toBeVisible()
})

test('someone who eats vegan gets vegan shakes and meals after one tap', async ({ page }) => {
  await open(page, '/eat', { profile: { ...person, allergies: [] } })
  await answer(page, 'How do you eat?')
  await page.getByRole('button', { name: 'Vegan', exact: true }).click()
  await page.getByRole('button', { name: 'My food', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'You eat vegan' })).toBeVisible()
  await page.goto('/#/meals?size=regular')
  const cards = page.getByRole('list').getByRole('listitem')
  await expect(cards.first()).toBeVisible()
  expect((await cards.allInnerTexts()).join(' ')).not.toMatch(/chicken|beef|turkey|salmon|cheese|yogurt/i)
  await page.goto('/#/shake')
  await expect(page.getByRole('button', { name: 'Soy milk', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Whole milk', exact: true })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('a snack and a dessert are logged by the piece, and changed or taken off again', async ({ page }) => {
  await open(page, '/snacks', { profile: { ...person, allergies: [], eats: 'all' } })
  await page.getByRole('button', { name: 'Add Cottage cheese', exact: true }).click()
  await page.getByRole('button', { name: 'Half a cup' }).click()
  await page.getByRole('button', { name: 'I ate this' }).click()
  await page.getByRole('button', { name: 'Nothing else' }).click() // what was in it comes next
  const today = page.getByRole('heading', { name: 'Extra food today' }).locator('..')
  await expect(today).toContainText('92 kcal, 12 g protein')
  await today.getByRole('button', { name: 'More Cottage cheese' }).click()
  await expect(today).toContainText('183 kcal')
  await page.getByRole('searchbox').fill('black bean brownies')
  await page.getByRole('button', { name: /^Fudgy black bean brownies/ }).click()
  await expect(page.getByText('One whole brownie is about 161 kcal, 5 g protein, and the recipe makes 9.')).toBeVisible()
  await page.getByRole('button', { name: 'Half a brownie' }).click()
  await page.getByRole('button', { name: 'I ate this' }).click()
  await page.goto('/#/eat')
  await expect(page.getByRole('group', { name: 'How much Fudgy black bean brownies' })).toContainText('half a brownie')
  await expect(page.getByText(/Together 264 kcal/)).toBeVisible()
  await page.getByRole('button', { name: 'Less Fudgy black bean brownies' }).click()
  await page.getByRole('button', { name: 'Remove the last of Fudgy black bean brownies' }).click()
  await expect(page.getByText(/Together 183 kcal/)).toBeVisible()
})

test('a snack that is not on the list is typed in, estimated, and one tap away next time', async ({ page }) => {
  await open(page, '/snacks', { profile: { ...person, allergies: [], eats: 'all' } })
  await page.getByRole('button', { name: 'Add something else', exact: true }).click()
  await page.getByLabel('What did you have?').fill("grandma's brownie")
  await page.getByRole('button', { name: 'Use this estimate' }).click()
  await expect(page.getByLabel('Calories in one brownie')).toHaveValue('227')
  await page.getByRole('button', { name: 'Next: how much' }).click()
  await page.getByRole('button', { name: '2 brownies' }).click()
  await page.getByRole('button', { name: 'Add to today' }).click()
  await expect(page.getByRole('heading', { name: 'Extra food today' }).locator('..')).toContainText('454 kcal')
  await page.reload()
  await expect(page.getByRole('button', { name: "Add grandma's brownie" })).toBeVisible()
})

test('Maxes is not in the bar at the bottom, but in the box at the top of Workout', async ({ page }) => {
  await open(page, '/workout', {})
  await expect(page.getByRole('navigation').getByRole('link')).toHaveText(['Plan', 'Workout', 'Exercises', 'Eat', 'Progress'])
  await page.getByRole('link', { name: 'Maxes' }).first().click()
  await expect(page.getByRole('heading', { name: 'Maxes', exact: true })).toBeVisible()
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Workout' })).toHaveAttribute('aria-current', 'page')
  await fits(page)
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL(/#\/workout$/)
})

const EVE = new Date('2026-12-24T09:00:00')
const REST = new Date('2026-12-23T09:00:00') // a normal rest day
test('a holiday is an off day, and a workout they did can be added', async ({ page }) => {
  await open(page, '/plan', {}, EVE)
  await expect(page.getByRole('heading', { name: 'Merry Christmas Eve, Sam!' })).toBeVisible()
  await expect(page.locator('[data-festive=christmas]')).toHaveCount(1)
  await fits(page)
  await expect(page.locator('[data-logo=christmas]')).toHaveCount(1) // the Santa hat
  await expect(page.locator('[data-pile] canvas')).toHaveCount(2)
  await page.getByRole('button', { name: 'I already worked out, add it' }).click()
  const card = page.locator('section').filter({ hasText: 'Log a workout or sport' }).first()
  await card.getByRole('button', { name: 'Upper', exact: true }).click()
  await card.getByRole('button', { name: /^Okay/ }).click()
  await card.getByRole('button', { name: /^(Save|Log)/ }).click()
  await expect(page.getByText('You worked out today. Now enjoy the rest of the day.')).toBeVisible()
  expect((await saved(page)).logs).toMatchObject([{ date: '2026-12-24', lift: { what: 'Upper' } }])
  await page.goto('./#/badges')
  await expect(page.getByRole('listitem').filter({ hasText: 'Christmas Eve workout' }).first()).toContainText('Dec 24')
  await fits(page)
})
test('all badges in one place: the earned ones on top, and how to earn the rest below', async ({ page }) => {
  await open(page, '/progress', { ...yearState(), prefs: {}, badgesSeen: ['workouts:1', 'workouts:10', 'time:1', 'best', 'weeks:4', 'weeks:12', 'bests:10'] }, new Date('2026-12-30T09:00:00'))
  await page.getByRole('button', { name: 'Keep going' }).click() // a holiday badge they were not told about yet
  await page.getByRole('link', { name: 'My badges' }).click()
  const mine = page.getByRole('list', { name: 'Badges you earned' })
  await expect(mine.getByRole('button', { name: /^10 workouts/ })).toBeVisible()
  await expect(mine.getByText('25 workouts')).toHaveCount(0)
  await fits(page)
  await page.screenshot({ path: test.info().outputPath('badges.png'), fullPage: true })
  await mine.getByRole('button', { name: /^10 workouts/ }).click()
  await expect(page.getByRole('dialog')).toContainText('Ten times you showed up.')
  await page.screenshot({ path: test.info().outputPath('one.png') })
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: /^Not earned yet/ }).click()
  await expect(page.getByRole('heading', { name: 'Not earned yet' })).toBeInViewport()
  const next = page.getByRole('list', { name: 'Workouts done, not earned yet' })
  await expect(next.getByRole('listitem').first()).toContainText('25 workoutsFinish 25 workouts in all.1 more to go')
  await page.getByRole('button', { name: /more in Workouts done/ }).click()
  await expect(next.getByText('Finish 1,000 workouts in all.')).toBeVisible()
  await fits(page)
  await page.getByRole('button', { name: 'My road' }).click()
  await expect(page.getByText('You are here')).toBeVisible()
  await fits(page)
})
test('a workout can be logged as Hard, between Okay and Spent, and the plan stays', async ({ page }) => {
  await open(page, '/plan', {}, REST)
  await add(page, 'Workout', 'Log a workout or sport')
  const card = page.getByRole('dialog', { name: 'Log a workout or sport' })
  await card.getByRole('button', { name: 'Running', exact: true }).click()
  const feels = card.getByRole('group', { name: 'How hard was it' })
  await expect(feels.getByRole('button')).toHaveText([/^Fresh/, /^Okay/, /^HardBut I could do more/, /^Spent/])
  await feels.getByRole('button', { name: /^Hard/ }).click()
  await fits(page)
  await card.screenshot({ path: test.info().outputPath('hard.png') })
  await card.getByRole('button', { name: 'Save', exact: true }).click()
  expect((await saved(page)).logs).toMatchObject([{ date: '2026-12-23', activity: 'Running', feel: 'hard', adjust: false }])
  await expect(card).toHaveCount(0)
  await page.reload()
  expect((await saved(page)).logs).toMatchObject([{ feel: 'hard' }])
})
test('abs can be logged as an extra, and changed later', async ({ page }) => {
  await open(page, '/plan', {}, REST)
  await add(page, 'Workout', 'Log a workout or sport')
  const card = page.getByRole('dialog', { name: 'Log a workout or sport' })
  await card.getByRole('button', { name: 'Abs', exact: true }).click()
  await expect(card.getByRole('link', { name: 'Pick an ab workout' })).toHaveAttribute('href', /#\/abs$/)
  await expect(card.getByRole('checkbox')).toHaveCount(0) // never a workout of the week
  await card.getByLabel('Minutes').fill('10')
  await card.getByRole('button', { name: /^Okay/ }).click()
  await fits(page)
  await card.screenshot({ path: test.info().outputPath('abs.png') })
  await card.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Your abs are an extra')).toBeVisible()
  const [log] = (await saved(page)).logs
  expect(log).toMatchObject({ date: '2026-12-23', activity: 'Quick abs', mins: 10, feel: 'okay', adjust: false })
  expect(log).not.toHaveProperty('workout')
  await page.goto('./#/history')
  await expect(page.getByText('0 workouts this week')).toBeVisible()
  await page.getByRole('button', { name: /^Quick abs/ }).click()
  await expect(page.getByRole('button', { name: 'Abs', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('Minutes').fill('12')
  await page.getByRole('button', { name: 'Save the change' }).click()
  expect((await saved(page)).logs).toMatchObject([{ activity: 'Quick abs', mins: 12 }])
})
test('on a holiday they can train anyway', async ({ page }) => {
  await open(page, '/workout', {}, EVE)
  await expect(page.getByRole('heading', { name: 'Off day', level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Yes, I just want to train' }).click()
  await expect(page.getByRole('heading', { name: 'Upper workout', level: 1 })).toBeVisible()
  expect((await saved(page)).planner.holidays).toEqual({ train: ['2026-12-24'] })
})
test('a rest day asks if they want to train, and no means rest', async ({ page }) => {
  await open(page, '/plan', {}, REST)
  await expect(page.getByText('Do you want to work out today?')).toBeVisible()
  await fits(page)
  await page.getByRole('button', { name: 'No, I want to relax and hang with my family' }).click()
  await expect(page.getByText('Enjoy your rest.')).toBeVisible()
  await page.goto('./#/workout')
  await expect(page.getByRole('heading', { name: 'Rest day', level: 1 })).toBeVisible()
  await expect(page.getByText('Enjoy your rest.')).toBeVisible()
  await page.getByRole('button', { name: 'I changed my mind' }).click()
  await page.getByRole('button', { name: 'Yes, I just want to train' }).click()
  await expect(page.getByRole('heading', { name: 'Extra workout', level: 1 })).toBeVisible()
  expect((await saved(page)).moves).toEqual({})
})
test('yes on a rest day on the Plan tab opens a workout', async ({ page }) => {
  await open(page, '/plan', {}, REST)
  await page.getByRole('button', { name: 'Yes, I just want to train' }).click()
  await expect(page.getByRole('heading', { name: 'Extra workout', level: 1 })).toBeVisible()
})
test('holiday looks can be tried on and switched off, and off days are theirs to choose', async ({ page }) => {
  await open(page, '/holidays', {}, new Date('2026-12-28T09:00:00'))
  await expect(page.locator('[data-festive]')).toHaveCount(0) // the look is gone after a few days
  await page.getByRole('button', { name: 'Easter' }).click()
  await expect(page.locator('[data-festive=easter]')).toHaveCount(1)
  await fits(page)
  await page.getByRole('button', { name: 'Back to today' }).click()
  await expect(page.locator('[data-festive]')).toHaveCount(0)
  await page.getByRole('checkbox', { name: /Halloween/ }).check()
  await page.getByRole('checkbox', { name: 'Season and holiday looks' }).uncheck()
  const s = await saved(page)
  expect(s.planner.holidays.off).toContain('halloween'); expect(s.look.festive).toBe(false)
})

// ---- the streak, and today outside the app ----
const ate = (n: number) => ({ food: { days: Object.fromEntries(Array.from({ length: n }, (_, i) => { const d = new Date(NOW); d.setDate(d.getDate() - n + i); return [`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, { meals: { lunch: { kcal: 700, protein: 40 } }, log: [] }] })) } })
test('one tap on a meal makes the streak a day longer', async ({ page }) => {
  await open(page, '/plan', ate(3))
  await expect(page.getByText('3-day streak')).toBeVisible()
  await page.getByRole('checkbox', { name: 'Breakfast, done' }).click()
  await expect(page.getByText('4-day streak')).toBeVisible()
  await fits(page)
})
test('a weigh-in makes the streak a day longer', async ({ page }) => {
  await open(page, '/plan', ate(3))
  await expect(page.getByText('3-day streak')).toBeVisible()
  await add(page, 'Weight')
  // the + goes to the page with all the numbers, and only the weight is enough
  await expect(page.getByLabel('Visceral fat', { exact: true })).toBeVisible(); await fits(page)
  const box = page.getByLabel('Weight', { exact: true })
  await box.fill('176'); await box.press('Enter')
  await expect(page).toHaveURL(/plan/)
  await expect(page.getByText('4-day streak')).toBeVisible()
  expect(Object.keys((await saved(page)).weighOn)).toHaveLength(1)
})
test('the installed app offers the home screen once, and the page explains it', async ({ page }) => {
  await page.addInitScript(() => { const real = window.matchMedia.bind(window); window.matchMedia = (q) => (q.includes('standalone') ? { ...real('all'), matches: true, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList : real(q)) })
  await open(page, '/plan', ate(3))
  await answer(page, 'See your streak without opening the app')
  await page.getByRole('link', { name: 'Show me how' }).click()
  await expect(page.getByRole('heading', { name: 'On your home screen', level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'The Muscle calendar in a widget' })).toBeVisible()
  await fits(page)
  await page.goto('/#/plan')
  await expect(page.getByText('3-day streak')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Show me how' })).toHaveCount(0)
})

test('the whole app can be blue, with a text color that suits it, and back again', async ({ page }) => {
  await open(page, '/more?part=look', {}, new Date('2026-12-28T09:00:00'))
  await page.getByRole('link', { name: /^Make it yours/ }).click()
  const bg = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim())
  const before = await bg()
  await page.getByRole('group', { name: 'Color of the app' }).getByRole('button', { name: 'Blue' }).click()
  await expect.poll(bg).not.toBe(before)
  await page.getByRole('group', { name: 'Color of the text' }).getByRole('button', { name: 'Gold' }).click()
  await fits(page)
  await page.reload()
  expect(await bg()).not.toBe(before)
  expect((await saved(page)).look).toMatchObject({ style: 'blue', text: 'gold', accent: 'blue' })
  await page.getByRole('button', { name: 'Back to the default' }).click()
  await expect.poll(bg).toBe(before)
})

test('Default follows the holidays, and a picked color stays', async ({ page }) => {
  await open(page, '/look', { look: { text: 'gold' } }, new Date('2026-12-24T09:00:00'))
  const bg = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim())
  const colors = page.getByRole('group', { name: 'Color of the app' })
  await expect(colors.getByRole('button', { name: 'Default' })).toHaveAttribute('aria-pressed', 'true')
  const christmas = await bg()
  expect(['#08080a', '#f6f6f3']).not.toContain(christmas)
  await colors.getByRole('button', { name: 'Blue' }).click()
  await expect.poll(bg).not.toBe(christmas)
  await colors.getByRole('button', { name: 'Default' }).click()
  await expect.poll(bg).toBe(christmas)
  await fits(page)
})

test('at 14, Google Calendar and reminders can be switched on', async ({ page }) => {
  await open(page, '/more?part=reminders', { profile: { ...person, age: 14, calendar: 'google' }, planner: { autoCal: true } })
  await unfold(page, 'Phone and calendar')
  await expect(page.getByRole('button', { name: 'Connect Google Calendar' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Test reminder' })).toBeVisible()
})

test('the calendar is one tap from every tab, and leads back to it', async ({ page }) => {
  await open(page, '/plan', {})
  for (const [path, name] of [['/plan', 'Plan'], ['/workout', 'Workout'], ['/exercises', 'Exercises'], ['/eat', 'Eat'], ['/progress', 'Progress'], ['/more', 'Settings']]) {
    await page.goto(`/#${path}`)
    const go = page.locator('header').getByRole('link', { name: 'My calendar' })
    await expect(go).toBeInViewport()
    await fits(page)
    await go.click()
    await expect(page.getByRole('heading', { name: 'My calendar' })).toBeVisible()
    await page.locator('header').getByRole('link', { name, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`#${path}$`))
  }
})

test('the calendar: an imported file, a typed event, holidays and the plan together', async ({ page }) => {
  await open(page, '/calendar', { profile: { ...person, calendar: 'apple' } })
  await expect(page.getByRole('heading', { name: 'My calendar' })).toBeVisible()
  await fits(page)
  const day = await page.evaluate(() => { const d = new Date(), p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}` })
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'UID:x1', `DTSTART:${day}T200000`, `DTEND:${day}T210000`, 'SUMMARY:Choir practice', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
  await page.getByLabel('Choose a calendar file').setInputFiles({ name: 'home.ics', mimeType: 'text/calendar', buffer: Buffer.from(ics) })
  await expect(page.getByText('1 event is in your Muscle calendar.')).toBeVisible()
  await expect(page.getByText('Choir practice')).toBeVisible()
  await page.getByRole('button', { name: 'Plan shopping' }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Grocery shopping', { exact: true })).toBeVisible()
  await page.getByLabel('Choose a calendar file').setInputFiles({ name: 'cat.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') })
  await expect(page.getByText('That is not a calendar file.')).toBeVisible()
  await fits(page)
  await page.reload()
  await expect(page.getByText('Choir practice')).toBeVisible()
  await page.getByRole('button', { name: 'Remove Your imported calendar' }).click()
  await fits(page)
  await page.getByRole('button', { name: 'Yes, remove it' }).click()
  await expect(page.getByText('Choir practice')).toHaveCount(0)
  await expect(page.getByText('Grocery shopping', { exact: true })).toBeVisible() // what they typed stays
})

test('a game in the calendar: is it yours, move the workout, food on the day', async ({ page }) => {
  const mine = [{ id: 'a', title: 'Hadley soccer game', date: '2026-11-03', start: '17:00' }, { id: 'b', title: 'Football game', date: '2026-11-06', start: '19:00' }]
  await open(page, '/plan', { programStart: '2026-10-26', profile: { ...person, age: 16, daysPerWeek: 3, level: 'beginner' }, planner: { mine } }, new Date('2026-11-02T09:00:00'))
  await answer(page)
  await expect(page.getByText('Are you playing in “Hadley soccer game”?')).toBeVisible()
  await page.getByRole('button', { name: 'No', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, I play' }).click()
  await expect(page.getByText('Go in with fresh legs?')).toBeVisible()
  await fits(page)
  expect((await saved(page)).moves).toEqual({}) // nothing moves before the yes
  await page.getByRole('button', { name: 'Yes, move it' }).click()
  await expect(page.getByText('Go in with fresh legs?')).toHaveCount(0)
  expect(Object.keys((await saved(page)).moves)).toContain('2026-11-06')
})

test.describe('with a pretend calendar server', () => {
test.use({ serviceWorkers: 'block' })
// Dan, December 24, 2026: calendars are for everyone from 14, not only adults
for (const age of [30, 14, 13]) test(`a calendar link at ${age}: a wrong one, a good one, and new events by themselves`, async ({ page }) => {
  let title = 'Choir practice', status = 200
  let day = ''
  const asked: string[] = []
  await page.route('**/calendar', (r) => {
    if (r.request().method() !== 'POST') return r.fallback()
    asked.push(r.request().postDataJSON().url)
    return r.fulfill({ status, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'text/calendar' }, body: ['BEGIN:VCALENDAR', 'VERSION:2.0', 'X-WR-CALNAME:Home', 'BEGIN:VEVENT', 'UID:x1', `DTSTART:${day}T200000`, `DTEND:${day}T210000`, `SUMMARY:${title}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') })
  })
  await open(page, '/calendar', { profile: { ...person, age, calendar: 'google' } })
  day = await page.evaluate(() => new Date().toLocaleDateString('sv').replace(/-/g, ''))
  const box = page.getByLabel('Your calendar link'), go = page.getByRole('button', { name: 'Connect', exact: true })
  await box.fill('https://calendar.google.com/calendar/u/0?cid=abc')
  await go.click()
  await expect(page.getByText('You need the one called "Secret address in iCal format"')).toBeVisible()
  expect(asked).toHaveLength(0)
  await fits(page)
  await box.fill('https://calendar.google.com/calendar/ical/sam/private-abc/basic.ics')
  await go.click()
  await expect(page.getByText('Connected. 1 event is in your Muscle calendar.')).toBeVisible()
  await expect(page.getByText('Choir practice')).toBeVisible()
  await expect(page.getByText('Or bring in a file')).toHaveCount(0)
  await fits(page)
  title = 'Dinner with Alex'
  await page.getByRole('button', { name: 'Update now' }).click()
  await expect(page.getByText('Dinner with Alex')).toBeVisible()
  await expect(page.getByText('Choir practice')).toHaveCount(0)
  status = 404
  await page.getByRole('button', { name: 'Update now' }).click()
  await expect(page.getByText('This link stopped working.')).toBeVisible()
  await expect(page.getByText('Dinner with Alex')).toBeVisible()
  // Dan, December 26, 2026: every calendar they added can be removed, at every age, and it asks first
  await page.getByRole('button', { name: 'Remove Home' }).click()
  await expect(page.getByText('Remove “Home”?')).toBeVisible()
  await fits(page)
  await page.getByRole('button', { name: 'Keep it' }).click()
  await expect(page.getByText('Dinner with Alex')).toBeVisible()
  // a second one stays when the first one goes
  status = 200; title = 'Swim class'
  await page.getByRole('button', { name: 'Add another' }).click()
  await box.fill('https://calendar.google.com/calendar/ical/alex/private-def/basic.ics')
  await go.click()
  await expect(page.getByText('Swim class')).toBeVisible()
  await page.getByRole('button', { name: 'Remove Home' }).first().click()
  await page.getByRole('button', { name: 'Yes, remove it' }).click()
  await expect(page.getByText('Dinner with Alex')).toHaveCount(0)
  await expect(page.getByText('Swim class')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Swim class')).toBeVisible()
  expect((await saved(page)).planner.links).toHaveLength(1)
})
})

test('filling in sleep for earlier nights does not make the streak longer', async ({ page }) => {
  await open(page, '/plan', ate(1))
  await expect(page.getByText('1-day streak')).toBeVisible()
  await page.goto('/#/progress?part=body')
  await page.getByRole('button', { name: 'Earlier week' }).click()
  const nights = page.getByRole('button', { name: /: not filled in$/ })
  for (let i = 0; i < 3; i++) {
    await nights.first().click()
    await page.getByRole('button', { name: /^8( h|$)/ }).first().click()
    await page.getByRole('button', { name: 'Done', exact: true }).click()
  }
  await page.goto('/#/plan')
  await expect(page.getByText('2-day streak')).toBeVisible() // today, once
})

test('running and the other cardio have their animation on the Exercises tab', async ({ page }) => {
  await open(page, '/exercises', {})
  await page.getByRole('button', { name: 'Cardio', exact: true }).click()
  await page.getByRole('button', { name: /^Running/ }).click()
  await expect(page.getByText('Land with your foot under your hips')).toBeVisible()
  await page.getByRole('button', { name: 'Cardio', exact: true }).click()
  await page.getByLabel('Search exercises').fill('mountain climber')
  await expect(page.getByText('Mountain climber', { exact: true })).toBeVisible()
})

test('the Exercises tab lists every exercise, and Recommended has a tab of its own', async ({ page }) => {
  await open(page, '/exercises', {})
  const total = Number(/All (\d+)/.exec(await page.getByText(/^All \d+, with a demo/).innerText())![1]), links = page.locator('main a[href*="/exercises/"]')
  await expect(links).toHaveCount(total); await fits(page)
  await page.getByRole('button', { name: 'Recommended' }).click()
  await expect(page.getByRole('list', { name: 'Ideas for you' })).toBeVisible(); await fits(page)
  await page.getByRole('button', { name: 'Chest', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Best for you' }).getByRole('listitem')).toHaveCount(6); await fits(page)
  await page.getByRole('list', { name: 'Best for you' }).getByRole('link').first().click()
  await page.getByRole('button', { name: 'Back' }).click()
  await page.getByRole('button', { name: /^See all \d+ for chest/ }).click()
  await expect.poll(() => links.count()).toBeGreaterThan(6) // the list needs a moment
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(links).toHaveCount(total)
})

test('eat it again has Recent, Most common and All, and one tap adds it', async ({ page }) => {
  const at = (d: string) => Date.parse(`${d}T12:00:00`), one = (id: string, d: string, name: string, more: object) => ({ id, at: at(d), name, kind: 'food', kcal: 100, protein: 5, ...more })
  const pie = { of: 'Apple pie', one: 'slice', n: 1, kcal: 300, protein: 3 }
  const days = {
    '2026-12-20': { meals: { lunch: { kcal: 700, protein: 40, what: '2 tacos and rice', at: at('2026-12-20') } }, log: [one('a', '2026-12-20', 'Apple pie', { piece: pie, kcal: 300, protein: 3 })] },
    '2026-12-21': { meals: { lunch: { kcal: 700, protein: 40, what: '2 tacos and rice', at: at('2026-12-21') } }, log: [one('b', '2026-12-21', 'Turkey sandwich', {})] },
  }
  await open(page, '/eat', { profile: { ...person, meals: 3, allergies: [], eats: 'all' }, food: { days } })
  await unfold(page, /^Eat it again/)
  const box = page.getByRole('region', { name: 'Eat it again' })
  await expect(box.getByText('Turkey sandwich')).toBeVisible()
  await box.getByRole('button', { name: 'Most common' }).click()
  await expect(box.getByText('Apple pie')).toHaveCount(0)
  await box.getByRole('button', { name: 'Add 2 tacos and rice again' }).click()
  await expect(page.getByRole('button', { name: 'Remove Lunch' })).toBeVisible()
  await box.getByRole('button', { name: 'All', exact: true }).click()
  await expect(box.getByRole('listitem')).toHaveText([/^2 tacos/, /^Apple pie/, /^Turkey/])
  await box.getByRole('button', { name: 'Add Apple pie again' }).click()
  await expect(page.getByRole('group', { name: 'How much Apple pie' })).toContainText('1 slice')
  await fits(page)
})

test('quick ab workout: one tap on Workout starts it, and it saves an extra that leaves the week alone', async ({ page }) => {
  test.slow() // ten minutes of test clock take WebKit on GitHub 28 to 30 seconds, and the limit is 30
  await open(page, '/workout', { prefs: { abs: { count: 3 } } }, new Date('2026-12-28T09:00:00')) // a day without falling snow, which is slow with a test clock
  await page.getByRole('button', { name: 'Quick ab workout, 3 rounds' }).click()
  const box = page.getByRole('dialog', { name: 'Quick ab workout' })
  await expect(box.getByText('Get ready')).toBeVisible()
  await fits(page)
  await page.clock.runFor(11_000)
  await expect(box.getByText('Go', { exact: true })).toBeVisible()
  await box.getByRole('button', { name: 'Pause', exact: true }).click()
  await expect(box.getByText('Paused', { exact: true })).toBeVisible()
  // closed and opened again: it stands where it was
  await page.reload()
  await expect(box.getByText('Paused', { exact: true })).toBeVisible()
  await box.getByRole('button', { name: 'Keep going' }).click()
  await expect(box.getByText('Round 1 of 3, move 1 of 3')).toBeVisible()
  await page.clock.runFor(151_000)
  await expect(box.getByText('Round 1 done. Rest')).toBeVisible()
  await expect(box.getByText('Round 2 of 3, move 1 of 3')).toBeVisible()
  await fits(page)
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/rest.png` })
  await page.clock.runFor(425_000)
  await expect(page.getByText('That was your first one.')).toBeVisible()
  await fits(page)
  const s = await saved(page)
  expect(s.abs).toBeUndefined()
  expect(s.logs).toMatchObject([{ activity: 'Quick abs', date: '2026-12-28', mins: 10 }])
  // the planned workout is still there
  await page.goto('/#/workout')
  await expect(page.getByRole('button', { name: 'Start gym mode' })).toBeVisible()
})

test('quick ab workout on Plan asks the health check first, and shows every workout with its source', async ({ page }) => {
  await open(page, '/plan', { health: undefined, profile: { ...person, age: 13, level: 'new', injuries: ['lower back'] } })
  await add(page, 'Workout', 'Quick abs')
  await expect(page.getByRole('dialog', { name: 'Health check' })).toBeVisible()
  await page.getByRole('checkbox', { name: 'None of these' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  const box = page.getByRole('dialog', { name: 'Quick ab workout' })
  await expect(box.getByText('Get ready')).toBeVisible()
  await box.getByRole('button', { name: 'End' }).click()
  await expect(page.getByRole('heading', { name: 'All ab workouts' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Hard', exact: true })).toHaveCount(0)
  const list = page.getByRole('region', { name: 'All ab workouts' })
  await list.getByRole('button', { name: /\d+ workouts?\./ }).first().click()
  // each one shows its source when it is open
  const mayo = list.getByRole('link', { name: /Mayo Clinic/ }).first(), rows = list.getByRole('list').getByRole('button', { expanded: false })
  for (let i = 0; i < await rows.count() && !(await mayo.count()); i++) await rows.nth(i).click()
  await expect(page.getByRole('link', { name: /Mayo Clinic/ }).first()).toBeVisible()
  expect((await saved(page)).logs ?? []).toEqual([])
  await fits(page)
})

test('the Sunday check-in goes on to the meals, and choose for me fills the week and the shopping list', async ({ page }) => {
  await open(page, '/checkin', { profile: { ...person, birth: '1996-05-05', allergies: [], eats: 'all', tastes: 'most' } }, new Date('2026-12-27T10:00:00'))
  await page.getByRole('button', { name: 'Use this plan for next week' }).click()
  await expect(page.getByRole('heading', { name: 'Meal plan' })).toBeVisible()
  await page.getByRole('group', { name: 'Time to cook on Tuesday' }).getByRole('button', { name: 'Little' }).click()
  await page.getByRole('button', { name: 'Choose for me' }).click()
  await expect(page.getByRole('button', { name: /^Change dinner on/ })).toHaveCount(7)
  await fits(page)
  let s = await saved(page)
  expect(Object.keys(s.food.menu.days)).toHaveLength(7)
  expect(s.food.shopping.length).toBeGreaterThan(20)
  for (const x of Object.values(s.food.menu.days['2026-12-29']) as { mins: number; left?: string }[]) expect(x.left ? 0 : x.mins).toBeLessThanOrEqual(15)
  // change one meal: only that one is new, and it is theirs
  await page.getByRole('button', { name: 'Change dinner on Monday' }).click()
  const sheet = page.getByRole('dialog', { name: 'Monday, dinner' })
  await sheet.getByLabel('Search meals').fill('smash burgers')
  await sheet.getByRole('button', { name: /^Smash burgers/ }).click()
  await expect(sheet).toHaveCount(0)
  s = await saved(page)
  expect(s.food.menu.days['2026-12-28'].dinner).toMatchObject({ id: 'r039', mine: true })
  expect(s.food.shopping.some((x: { name: string }) => /ground beef/i.test(x.name))).toBe(true)
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page).toHaveURL(/\/plan$/)
  // a new allergy changes the meals that no longer fit, without a question
  // written while the page loads: the open app saves too, right after Done, and would put the old answer back
  await page.addInitScript(() => { const x = JSON.parse(localStorage.getItem('muscle-app')!); x.state.profile.allergies = ['wheat']; localStorage.setItem('muscle-app', JSON.stringify(x)) })
  await page.reload()
  await expect.poll(async () => (await saved(page)).food.menu.days['2026-12-28'].dinner.id).not.toBe('r039')
})

test('a teen starts in the middle of a week, picks meals and ticks one, without numbers', async ({ page }) => {
  await open(page, '/eat?part=meals', { profile: { ...person, age: 15, birth: '2011-05-05', goal: 'hard', allergies: [], eats: 'all' } }, new Date('2026-12-31T07:00:00'))
  await page.getByRole('link', { name: 'Plan my meals' }).click()
  await page.getByRole('button', { name: 'Only some' }).click()
  const foods = page.getByRole('dialog', { name: 'Which foods do you like?' })
  for (const g of ['Meat and fish', 'Eggs, dairy and beans', 'Rice, bread and potatoes', 'Fruit']) await foods.getByRole('button', { name: `Select all: ${g}` }).click()
  await expect(foods.getByText(/meals fit/)).toBeVisible()
  await foods.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('button', { name: 'Pick my own meals' }).click()
  const first = page.getByRole('dialog', { name: 'Thursday, breakfast' })
  await first.getByRole('list', { name: 'Good for this day' }).getByRole('listitem').first().getByRole('button').first().click()
  await expect(page.getByRole('dialog', { name: 'Thursday, lunch' })).toBeVisible() // straight on to the next empty place
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Choose the rest for me' }).click()
  await expect(page.getByRole('button', { name: /^Change \w+ on / })).toHaveCount(12)
  await expect(page.locator('main')).not.toContainText(/kcal|\d g/)
  await fits(page)
  await page.goto('/#/eat')
  await page.getByRole('checkbox', { name: /^Breakfast: / }).click()
  await expect(page.getByRole('button', { name: 'Remove Breakfast' })).toBeVisible()
  const s = await saved(page)
  expect(s.food.days['2026-12-31'].meals.breakfast.what).toBe(s.food.menu.days['2026-12-31'].breakfast.name)
})

test('the planned meals can be hidden, and a changed meal updates the day, the plan and the shopping list', async ({ page }) => {
  await open(page, '/ahead', { profile: { ...person, birth: '1996-05-05', allergies: [], eats: 'all', tastes: 'most' } }, new Date('2026-12-28T07:00:00'))
  await page.getByRole('button', { name: 'Choose for me' }).click()
  await expect(page.getByRole('button', { name: /^Change dinner on/ })).toHaveCount(7)
  const list = async () => JSON.stringify((await saved(page)).food.shopping.filter((x: { done?: boolean }) => !x.done).map((x: { name: string; amount?: number }) => [x.name, x.amount]).sort())
  const before = await list(), planned = (await saved(page)).food.menu.days
  await page.goto('/#/eat')
  await expect(page.getByRole('button', { name: 'Change dinner' })).toBeVisible()
  await fits(page)
  // pick another one
  await page.getByRole('button', { name: 'Change dinner' }).click()
  await page.getByRole('button', { name: 'Pick another meal' }).click()
  const sheet = page.getByRole('dialog', { name: 'Today, dinner' })
  await sheet.getByLabel('Search meals').fill('smash burgers')
  await sheet.getByRole('button', { name: /^Smash burgers/ }).click()
  await expect(page.getByRole('checkbox', { name: /^Dinner: Smash burgers/ })).toBeVisible()
  await expect.poll(list).not.toBe(before)
  const mid = await list()
  // they had something else
  await page.getByRole('button', { name: 'Change dinner' }).click()
  await page.getByRole('button', { name: 'I had something else' }).click()
  await page.getByLabel('What did you eat?').fill('2 eggs and a banana')
  await page.getByRole('button', { name: 'Look it up' }).click()
  await expect(page.getByText(/Your plan had Smash burgers/)).toBeVisible()
  await page.getByRole('button', { name: 'Save this meal' }).click()
  await expect(page.getByRole('button', { name: 'Remove Dinner' })).toBeVisible()
  await expect.poll(list).not.toBe(mid)
  await page.goto('/#/ahead')
  await expect(page.getByText('You had this instead of Smash burgers')).toBeVisible()
  await page.goto('/#/eat')
  await page.getByRole('button', { name: 'Remove Dinner' }).click()
  await expect(page.getByRole('checkbox', { name: /^Dinner: Smash burgers/ })).toBeVisible()
  await expect.poll(list).toBe(mid)
  // no plan: the meals are gone, and what they log still shows
  await page.getByRole('button', { name: "I don't follow a meal plan" }).click()
  await expect(page.getByRole('heading', { name: 'What you ate' })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /^(Breakfast|Shake)/ })).toHaveCount(0)
  await expect.poll(list).toBe('[]')
  await fits(page)
  await page.goto('/#/plan')
  await expect(page.getByRole('link', { name: 'Log a meal' })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /^(Breakfast|Shake)/ })).toHaveCount(0)
  // and back again, with the same meals
  await page.goto('/#/eat?part=you')
  await page.getByRole('switch', { name: /^Follow a meal plan/ }).click()
  await page.goto('/#/eat')
  await expect(page.getByRole('checkbox', { name: /^Breakfast: / })).toBeVisible()
  await expect.poll(list).toBe(mid)
  expect((await saved(page)).food.menu.days['2026-12-29']).toEqual(planned['2026-12-29'])
})

test('the meal plan shows what it costs, keeps to a weekly limit and uses their own prices', async ({ page }) => {
  await open(page, '/ahead', { done: true, profile: { ...person, tastes: 'most', allergies: [], eats: 'all' }, programStart: '2026-12-07' }, '2026-12-28T07:00:00')
  await page.getByRole('button', { name: 'Choose for me' }).click()
  const total = async () => Number((await page.getByText(/^About \$\d+$/).first().innerText()).replace(/\D/g, ''))
  const was = await total(), limit = Math.round(was * 0.85)
  await page.getByRole('button', { name: 'Set a weekly limit' }).click()
  await page.getByLabel(/Most I want to spend/).fill(String(limit))
  await page.getByRole('button', { name: 'Save my limit' }).click()
  await expect(page.getByText(/over your limit of/)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Swap .+ for / }).first()).toBeVisible()
  await fits(page)
  await page.getByRole('button', { name: 'Swap until I am under my limit' }).click()
  await expect(page.getByText(/under your limit of/).first()).toBeVisible()
  expect(await total()).toBeLessThanOrEqual(limit)
  await page.goto('/#/shopping')
  await expect(page.getByText(/^About \$\d+ to buy$/)).toBeVisible()
  await fits(page)
  await page.getByRole('button', { name: /Type what your store asks/ }).first().click()
  await page.getByLabel('Price in US dollars').fill('4.99')
  await fits(page)
  await page.getByRole('button', { name: 'Save my price' }).click()
  await expect(page.getByText('my price').first()).toBeVisible()
  const food = (await saved(page)).food
  expect(food.limit).toBe(limit)
  expect(Object.values(food.prices)[0]).toMatchObject({ usd: 4.99 })
})

test('the first Sunday of the month asks how money for food is', async ({ page }) => {
  await open(page, '/checkin', { done: true, profile: { ...person, tastes: 'most', allergies: [], eats: 'all' }, programStart: '2026-12-07' }, '2027-01-03T10:00:00')
  await expect(page.getByRole('heading', { name: 'How is money for food this month?' })).toBeVisible()
  await page.getByRole('button', { name: 'Very tight' }).click()
  await expect(page.getByText(/The cheapest meals come first now/)).toBeVisible()
  await fits(page)
  expect((await saved(page)).food.money).toMatchObject({ feel: 'very', at: '2027-01-03' })
  await page.goto('/#/eat')
  await expect(page.locator('h1').first()).toHaveText('Eat')
  await page.goto('/#/checkin')
  await expect(page.locator('h1').first()).toContainText('plan next week')
  await expect(page.getByRole('heading', { name: 'How is money for food this month?' })).toHaveCount(0)
})

test('family: shared dinners fit everyone, with portions and one shopping list', async ({ page }) => {
  await open(page, '/ahead', { done: true, profile: { ...person, tastes: 'most', allergies: [], eats: 'all' }, programStart: '2026-12-07' }, '2026-12-28T07:00:00')
  await page.getByRole('button', { name: 'Choose for me' }).click()
  await page.getByRole('link', { name: 'Add people' }).click()
  await page.getByLabel('First name').fill('Mia')
  await page.getByLabel('Age in years').fill('3')
  await page.getByRole('button', { name: 'Milk', exact: true }).click()
  await fits(page)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Mia' })).toBeVisible()
  await expect(page.getByText('Gets 1/4 of a serving')).toBeVisible()
  await page.getByRole('button', { name: 'Bigger portion for Mia' }).click()
  await expect(page.getByText('Gets 1/2 of a serving')).toBeVisible()
  await page.getByRole('button', { name: 'Sun', exact: true }).click()
  await fits(page)
  await expect(page.getByText(/kcal/)).toHaveCount(0)
  await page.getByRole('link', { name: 'Go to my meal plan' }).click()
  await expect(page.getByText('With Mia', { exact: true })).toHaveCount(6)
  await fits(page)
  await page.getByRole('button', { name: /With Mia/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Who gets what' })).toBeVisible()
  await expect(page.getByText(/Mia: cut everything into small, soft pieces/)).toBeVisible()
  await expect(page.getByText(/Not for Mia/)).toHaveCount(0)
  await fits(page)
  const { family } = (await saved(page)).food
  expect(family.people[0]).toMatchObject({ name: 'Mia', age: 3, allergies: ['milk'], n: 0.5 })
  expect(family.alone).toEqual([6])
})

test('the shopping list can be shared, copied and taken to a store', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { copied: string[]; shared: string[] }
    w.copied = []; w.shared = []
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t: string) => { w.copied.push(t); return Promise.resolve() } } })
    Object.defineProperty(navigator, 'share', { configurable: true, value: (x: { text: string }) => { w.shared.push(x.text); return Promise.resolve() } })
  })
  await open(page, '/shopping', {})
  await expect(page.getByRole('heading', { name: 'Send my list' })).toHaveCount(0)
  await page.getByLabel('Add to the list').fill('Milk'); await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByRole('button', { name: 'Share', exact: true }).click()
  await page.getByRole('button', { name: 'Copy', exact: true }).click()
  await expect(page.getByText('Your list is copied. Paste it anywhere.')).toBeVisible()
  const got = await page.evaluate(() => { const w = window as unknown as { copied: string[]; shared: string[] }; return [w.shared, w.copied] })
  expect(got).toEqual([['Shopping list\n- Milk'], ['Shopping list\n- Milk']])
  for (const name of ['Walmart', 'Kroger', 'Costco', 'Instacart', 'DoorDash', 'Uber Eats']) await expect(page.getByRole('link', { name })).toHaveAttribute('target', '_blank')
  await fits(page)
})

for (const age of [30, 15]) test(`someone who is ready is asked about the next level, age ${age}`, async ({ page }) => {
  const sessions: Record<string, unknown> = {}
  for (let k = 0; k < 28; k++) {
    const d = new Date(Date.UTC(2026, 8, 28 + Math.floor(k / 2) * 7 + (k % 2) * 3)).toISOString().slice(0, 10), kg = 40 + k
    sessions[d] = { date: d, name: 'Full body', startedAt: 1, finishedAt: 2, started: true, exercises: ['bench-press', 'back-squat'].map((exId) => ({ exId, range: [6, 10], target: { kg, reps: 8 }, plan: [{ reps: 8, kg, kind: 'work' }], sets: [{ reps: 8, kg, at: 1 }], rating: 'ideal' })) }
  }
  await open(page, '/progress?part=strength', { programStart: '2026-09-28', profile: { ...person, age, level: 'new', daysPerWeek: 3 }, sessions }, new Date('2027-01-01T09:00:00'))
  await page.getByRole('button', { name: 'Keep going' }).click()
  await expect(page.getByRole('heading', { name: 'You are ready for Beginner' })).toBeVisible(); await fits(page)
  await expect(page.getByText('What changes in your eating')).toBeVisible()
  await page.getByRole('button', { name: 'Move to Beginner' }).click()
  await expect(page.getByText('You are on Beginner now.')).toBeVisible(); expect((await saved(page)).profile.level).toBe('beginner')
  await page.getByRole('button', { name: 'Undo' }).click(); expect((await saved(page)).profile.level).toBe('new')
  await page.getByRole('button', { name: 'Stay on New' }).click()
  await expect(page.getByRole('heading', { name: 'You are ready for Beginner' })).toHaveCount(0); expect((await saved(page)).profile.level).toBe('new')
})

test('what to buy: helps them choose, and adds what they bought', async ({ page }) => {
  await open(page, '/buy', { profile: { ...person, equipment: [], gear: [] } })
  await expect(page.getByRole('heading', { name: 'These help you most' })).toBeVisible(); await fits(page)
  await page.getByRole('button', { name: /^Dumbbells/ }).click()
  await expect(page.getByText('Leave it in the store')).toBeVisible(); await fits(page)
  await page.getByRole('button', { name: 'I have this now' }).click()
  await expect(page.getByText('Which weights came with it?')).toBeVisible()
  expect((await saved(page)).profile.gear).toEqual(['dumbbells'])
  await page.goto('./#/exercises/bench-press')
  await page.getByRole('button', { name: 'Barbell and plates: what to buy' }).click()
  await expect(page.getByText('Best for most people')).toBeVisible(); await fits(page)
})

test('running with a vest: adults turn it on themselves, under 18 it is not there', async ({ page }) => {
  await open(page, '/vest', { profile: { ...person, gear: [...person.gear] } })
  await page.getByRole('button', { name: 'I have a vest' }).click()
  await expect(page.getByText('Is one of these true for you?')).toBeVisible(); await fits(page)
  await page.getByRole('button', { name: 'No, none of these. Turn it on' }).click()
  await expect(page.getByText(/^Walk with \d+ lb/)).toBeVisible(); expect((await saved(page)).vest).toEqual({ since: '2026-12-21' })
  await page.goto('./#/plan'); await expect(page.getByRole('heading', { name: 'Running with your vest' })).toBeVisible(); await fits(page)
})
test('running with a vest is not there at 16', async ({ page }) => {
  await open(page, '/vest', { vest: { since: '2026-12-01' }, profile: { ...person, age: 16, gear: [...person.gear, 'vest'] } })
  await expect(page).toHaveURL(/plan/); await expect(page.getByText('Running with your vest')).toHaveCount(0)
  await page.goto('./#/buy'); await expect(page.getByRole('heading', { name: 'What to buy', exact: true })).toBeVisible(); await expect(page.getByText('Weighted vest')).toHaveCount(0)
})

test('the weight trend shows this week, this month, this year and the total', async ({ page }) => {
  // a weigh-in every 2 days for 200 days, up to today
  const weights = Object.fromEntries(Array.from({ length: 101 }, (_, i) => [new Date(Date.UTC(2026, 11, 21 - 2 * i)).toISOString().slice(0, 10), 82 - i * 0.05]))
  await open(page, '/progress', { weights })
  const pick = page.getByRole('group', { name: 'Weight: time shown' }), chart = page.getByRole('img', { name: /^Body weight, from/ })
  await expect(pick.getByRole('button')).toHaveCount(4)
  const seen = new Set<string>()
  for (const [i, chartThere] of [false, true, true, true].entries()) {
    await pick.getByRole('button').nth(i).click()
    await expect(pick.getByRole('button').nth(i)).toHaveAttribute('aria-pressed', 'true')
    if (chartThere) { await expect(chart).toBeVisible(); seen.add((await chart.getAttribute('aria-label'))!) }
    await fits(page)
  }
  expect(seen.size).toBe(2) // the month starts later. All of it was this year, so year and total are the same
  await pick.getByRole('button').nth(1).click()
  const now = await chart.getAttribute('aria-label')
  await page.getByRole('button', { name: 'Earlier month' }).click()
  await expect(chart).not.toHaveAttribute('aria-label', now!)
  await fits(page)
})

test('a week with one weigh-in says so, and a longer time shows the chart', async ({ page }) => {
  await open(page, '/progress', { weights: { '2026-12-01': 80, '2026-12-05': 80.4, '2026-12-21': 81 } })
  const pick = page.getByRole('group', { name: 'Weight: time shown' })
  await pick.getByRole('button').nth(0).click()
  await expect(page.getByText('Not enough weigh-ins in this time.')).toBeVisible()
  await pick.getByRole('button').nth(1).click()
  await expect(page.getByRole('img', { name: /^Body weight, from/ })).toBeVisible()
})

test('saves a workout under a name, uses it another day, changes it and saves it again', async ({ page }) => {
  await open(page, '/workout', {})
  const sheet = page.getByRole('dialog', { name: /^Add to rotation/ }), mine = page.getByRole('group', { name: 'My workouts' })
  await own(page)
  await page.getByRole('button', { name: /^Rotation 1, place 1, empty/ }).click()
  await sheet.getByRole('checkbox').nth(0).click(); await sheet.getByRole('checkbox').nth(1).click()
  await sheet.getByRole('button', { name: 'Add 2 exercises' }).click()
  await page.getByRole('button', { name: 'Save this workout' }).click()
  await page.getByLabel('Name of this workout').fill('Garage day')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Saved as Garage day')).toBeVisible(); await fits(page)
  expect((await saved(page)).myWorkouts[0]).toMatchObject({ name: 'Garage day' })
  // another day: one tap, nothing to make again
  await page.getByRole('button', { name: /^Tue/ }).first().click()
  await mine.getByRole('button', { name: /Garage day/ }).click()
  await expect(page.getByRole('heading', { name: 'Garage day', exact: true })).toBeVisible()
  await expect(page.getByText(/^2 exercises ·/)).toBeVisible()
  // change it, and save it again
  await page.getByRole('button', { name: 'Add a rotation' }).click()
  await sheet.getByRole('button', { name: 'Calves', exact: true }).click(); await sheet.getByRole('checkbox').nth(0).click()
  await sheet.getByRole('button', { name: 'Add 1 exercise' }).click()
  await expect(page.getByText('You changed Garage day')).toBeVisible(); await fits(page)
  await page.getByRole('button', { name: 'Save as a new workout' }).click()
  await page.getByLabel('Name of this workout').fill('garage day')
  await expect(page.getByText(/already have a workout with this name/)).toBeVisible()
  await page.getByRole('button', { name: 'Not now' }).click()
  await page.getByRole('button', { name: 'Save the changes' }).click()
  await expect(page.getByText('Saved as Garage day')).toBeVisible()
  expect((await saved(page)).myWorkouts).toHaveLength(1); expect((await saved(page)).myWorkouts[0].blocks).toHaveLength(2)
  // the list: rename, one more round, and closing the app before Save loses nothing
  await page.getByRole('link', { name: 'Edit or delete' }).click()
  await page.getByRole('button', { name: 'Edit Garage day' }).click(); await fits(page)
  await page.getByLabel('Name of this workout').fill('Home day')
  await page.getByRole('button', { name: 'Change Rotation 1' }).click(); await page.getByRole('button', { name: 'One round more' }).click()
  await page.reload()
  await expect(page.getByLabel('Name of this workout')).toHaveValue('Home day')
  expect((await saved(page)).myWorkouts[0].name).toBe('Garage day')
  await page.getByRole('button', { name: 'Save the changes' }).click()
  await expect(page.getByRole('heading', { name: 'Home day' })).toBeVisible(); await fits(page)
  // the prepared day follows, and the workout can be started
  await page.getByRole('link', { name: 'Go to Workout' }).click()
  await page.getByRole('button', { name: /^Tue/ }).first().click()
  await expect(page.getByRole('region', { name: 'Rotation 1' }).getByText(/4 rounds/)).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('workout.png'), fullPage: true })
  await page.goto('./#/workouts')
  await page.getByRole('button', { name: 'Delete Home day' }).click(); await page.getByRole('button', { name: 'Yes, delete it' }).click()
  await expect(page.getByText('Save a workout once, then start it with one tap.')).toBeVisible(); expect((await saved(page)).myWorkouts).toEqual([])
})

test('their own workout: tap a day, type it, save, and it is ready to start', async ({ page }) => {
  await open(page, '/plan', {})
  await page.getByRole('link', { name: 'Use my own workout' }).click()
  await expect(page.getByRole('heading', { name: 'What will you do?' })).toBeVisible()
  const box = page.getByRole('textbox', { name: /^Your exercises for/ }), list = page.getByRole('list', { name: /^Your list for/ })
  // today, in their own words
  await box.fill('bench 3x10, squats and curls')
  await box.press('Enter')
  await expect(list.getByRole('button', { name: /Change$/ })).toHaveCount(3)
  await expect(list.getByText('3 sets of 10', { exact: true })).toBeVisible()
  // a move we only think we know: it asks. One we do not know is kept.
  await box.fill('tricep extensions 3x12, tire flips')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.getByRole('button', { name: 'Overhead triceps extension', exact: true }).click()
  await expect(list.getByText('Tire flips')).toBeVisible()
  await list.getByRole('button', { name: /^Barbell back squat/ }).click()
  await page.getByRole('button', { name: 'More sets' }).click()
  await fits(page)
  await page.reload() // not saved yet, and still there
  await expect(list.getByText(/^4 sets of/)).toBeVisible()
  // what is still in the box goes in too
  await box.fill('push-ups')
  await page.getByRole('button', { name: 'Save for today' }).click()
  await expect(page.getByRole('heading', { name: 'Today is ready' })).toBeVisible()
  await fits(page)
  // another day, every week, and rest on the days they leave empty
  await page.getByRole('button', { name: 'Fill in Tuesday too' }).click()
  await box.fill('deadlifts')
  await page.getByRole('button', { name: 'Every Tuesday' }).click()
  await page.getByRole('button', { name: 'Rest', exact: true }).click()
  await page.getByRole('button', { name: 'Save for Tuesday' }).click()
  await expect(page.getByText('Every Tuesday')).toBeVisible()
  await page.getByRole('button', { name: 'I am done' }).click()
  await expect(page.getByRole('heading', { name: 'Monday workout' })).toBeVisible()
  await page.getByRole('link', { name: 'See the workout first' }).click()
  await expect(page.getByText('Tire flips').first()).toBeVisible()
  await fits(page)
  // the one button on Plan starts their list too
  await page.getByRole('link', { name: 'Plan', exact: true }).click()
  await page.getByRole('link', { name: "I'm at the gym" }).click()
  await page.getByRole('button', { name: /^Skip warm-up/ }).first().click()
  const start = page.getByRole('dialog', { name: 'Before you start' }), bars = start.getByRole('button', { name: 'Safety bars' })
  if (await bars.isVisible()) await bars.click()
  await start.getByRole('button', { name: /^Looks good/ }).click()
  await expect(start).toBeHidden()
  const s = await saved(page)
  expect(s.sessions['2026-12-21'].exercises.map((e: { exId: string }) => e.exId)).toEqual(['bench-press', 'back-squat', 'db-curl', 'overhead-triceps-extension', 'own:tire-flip', 'push-up'])
  expect(s.planner.own.weekly['1'].from).toBe('2026-12-22')
})

test('quick abs: recommends ours for today with a reason', async ({ page }) => {
  await open(page, '/abs', { profile: { ...person, injuries: ['wrist'] } }, new Date('2026-12-28T09:00:00'))
  const rec = page.getByRole('region', { name: 'Recommended for you' })
  await expect(rec.getByText(/is still to come today/)).toBeVisible()
  await expect(rec.getByText(/For your goal/)).toBeVisible()
  await expect(rec.getByText(/sore wrist/)).toBeVisible()
  await fits(page)
  await page.getByRole('navigation', { name: 'On this page' }).getByRole('button', { name: 'Create your own' }).click()
  await expect(page.getByRole('heading', { name: 'Create your own' })).toBeInViewport()
})

test('quick abs: under 18 a Challenge is recommended too', async ({ page }) => {
  await open(page, '/abs', { profile: { ...person, age: 15 } }, new Date('2026-12-28T09:00:00'))
  await expect(page.getByRole('region', { name: 'Recommended for you' }).getByText(/This is a Challenge/)).toBeVisible(); await fits(page)
})

test('quick abs: on a rough day the recommended ones are easy, and the first one starts', async ({ page }) => {
  const rec = page.getByRole('region', { name: 'Recommended for you' })
  await open(page, '/abs', { checks: { '2026-12-28': { sore: 'very' } } }, new Date('2026-12-28T09:00:00'))
  await expect(rec.getByText(/ou are very sore, so take it slow/)).toBeVisible()
  const first = rec.getByRole('button', { name: /^Start/ }).first(), name = (await first.getAttribute('aria-label'))!.replace(/^Start |, recommended$/g, '')
  await first.click()
  await expect(page.getByRole('dialog', { name: 'Quick ab workout' })).toBeVisible()
  expect((await saved(page)).abs).toMatchObject({ name })
})

test('quick abs: change a workout, save it under a name, edit it later and run it', async ({ page }) => {
  await open(page, '/abs', { prefs: { abs: { count: 3 } } }, new Date('2026-12-28T09:00:00'))
  const moves = page.getByRole('list', { name: 'Moves in this workout' }).getByRole('listitem').filter({ has: page.getByRole('button', { name: /^Swap/ }) }), sheet = page.getByRole('dialog')
  const group = (name: string) => page.getByRole('region', { name: 'All ab workouts' }).getByRole('button', { name: new RegExp(`^${name} ?\\d+ workout`) })
  const kinds = (name: string) => page.getByRole('group', { name, exact: true })
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/abs.png`, fullPage: true })
  // a body part and a level together, one of them alone, and sorted
  await kinds('Level').getByRole('button', { name: /^Challenge/ }).click()
  await expect(group('Side abs')).toBeVisible()
  await kinds('Body part').getByRole('button', { name: /^Whole core/ }).click()
  await expect(page.getByText(/^\d+ workouts: Whole core, Challenge$/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start The full test' })).toBeVisible()
  await expect(group('Side abs')).toHaveCount(0); await fits(page)
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/picked.png`, fullPage: true })
  await kinds('Level').getByRole('button', { name: 'All', exact: true }).click()
  await expect(group('Beginner')).toBeVisible(); await expect(group('Challenge')).toBeVisible()
  await page.getByRole('button', { name: 'Longest first' }).click(); await expect(group('Beginner')).toHaveCount(0); await fits(page)
  await page.getByRole('button', { name: 'Show all', exact: true }).first().click()
  await page.getByRole('button', { name: 'Pick a style too' }).click()
  await kinds('Style').getByRole('button', { name: /^Standing/ }).click()
  const list = page.getByRole('region', { name: 'All ab workouts' }), standing = list.getByRole('button', { name: /^Standing abs/ }), folds = list.getByRole('button', { name: /\d+ workouts?\./ })
  for (let i = 0; i < await folds.count() && !(await standing.count()); i++) await folds.nth(i).click()
  await standing.click()
  await page.getByRole('button', { name: 'Change Standing abs', exact: true }).click()
  await expect(moves).toHaveCount(5); await fits(page)
  // see how it goes, swap one, take one out, add two
  await page.getByRole('button', { name: 'How to do Standing dead bug' }).click()
  await expect(page.getByText(/tap the opposite foot/)).toBeVisible()
  await page.getByRole('button', { name: 'Swap Standing knee press' }).click()
  await fits(page)
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/swap.png` })
  await sheet.getByRole('button', { name: 'Use Bear plank', exact: true }).click()
  await page.getByRole('button', { name: 'Take out Standing reach and crunch' }).click()
  await page.getByRole('button', { name: 'Add moves' }).click()
  await sheet.getByLabel('Search moves').fill('v-up')
  await sheet.getByRole('checkbox', { name: 'V-up', exact: true }).click(); await fits(page)
  await sheet.getByRole('button', { name: 'Add 1 move' }).click()
  await page.getByRole('button', { name: 'Move V-up up' }).click()
  // closing the app loses nothing
  await page.reload()
  await expect(moves).toHaveCount(5)
  await page.getByLabel('Name of this ab workout').fill('Garage abs')
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/edit.png`, fullPage: true })
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const mine = page.getByRole('region', { name: 'Create your own' })
  await expect(mine.getByRole('heading', { name: 'Garage abs' })).toBeVisible(); await fits(page)
  let s = await saved(page)
  expect(s.myAbs).toMatchObject([{ name: 'Garage abs', moves: ['standing-bicycle', 'standing-dead-bug', 'standing-side-crunch', 'v-up', 'bear-hold'] }])
  expect(s.absDraft).toBeUndefined()
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/list.png`, fullPage: true })
  // an unsaved mix is never thrown away without asking
  await mine.getByRole('button', { name: 'Create your own' }).click()
  await page.getByRole('button', { name: 'Add moves' }).click()
  await sheet.getByRole('checkbox', { name: 'Plank', exact: true }).click(); await sheet.getByRole('button', { name: 'Add 1 move' }).click()
  await page.goto('./#/abs')
  await expect(mine.getByText('Not saved yet.')).toBeVisible()
  await mine.getByRole('button', { name: 'Edit Garage abs' }).click()
  await page.getByRole('button', { name: 'Drop it and go on' }).click()
  // edit and save again under the same name
  await page.getByRole('button', { name: 'Take out V-up' }).click()
  await page.getByRole('button', { name: 'Save the changes' }).click()
  s = await saved(page)
  expect(s.myAbs).toHaveLength(1); expect(s.myAbs[0].moves).toHaveLength(4)
  // it runs whole, 3 rounds, even with "3 moves" picked for ours
  await mine.getByRole('button', { name: 'Start Garage abs' }).click()
  await expect(page.getByRole('dialog', { name: 'Quick ab workout' }).getByText('Round 1 of 3, move 1 of 4')).toBeVisible()
  await page.getByRole('button', { name: 'End', exact: true }).click()
  await mine.getByRole('button', { name: 'Delete Garage abs' }).click(); await mine.getByRole('button', { name: 'Yes, delete it' }).click()
  await expect(mine.getByRole('heading', { name: 'Garage abs' })).toHaveCount(0)
  expect((await saved(page)).myAbs).toEqual([])
})

test('Sunday: say when you can cook, or skip the meals', async ({ page }) => {
  await open(page, '/ahead?from=check', { profile: { ...person, allergies: [], eats: 'all' } })
  await page.getByRole('group', { name: /^Time to cook on/ }).first().getByRole('button', { name: 'Pre-made' }).click()
  await page.getByRole('button', { name: 'Microwave', exact: false }).first().click()
  await expect(page.getByText(/165 F/)).toBeVisible()
  await fits(page)
  expect((await saved(page)).food.menu.kitchen).toBe('micro')
  await page.getByRole('button', { name: 'Skip meals this week' }).click()
  await expect(page).toHaveURL(/plan/)
  expect(Object.keys((await saved(page)).food.menu.days)).toHaveLength(0)
})

test('groceries can be skipped, and the list is easy to change', async ({ page }) => {
  await open(page, '/ahead', { profile: { ...person, allergies: [], eats: 'all' } })
  await page.getByRole('button', { name: 'Choose for me' }).click()
  await page.getByRole('button', { name: 'Skip groceries' }).click()
  await expect(page.getByRole('heading', { name: 'Groceries skipped for this plan' })).toBeVisible()
  expect((await saved(page)).food.shopping).toHaveLength(0)
  await page.getByRole('button', { name: 'Make my shopping list' }).click()
  await page.getByRole('link', { name: 'Shopping list', exact: true }).first().click()
  const list = async () => (await saved(page)).food.shopping.filter((x: { gone?: boolean }) => !x.gone).length, n = await list()
  expect(n).toBeGreaterThan(5)
  await page.getByRole('button', { name: /^Remove / }).first().click()
  expect(await list()).toBe(n - 1)
  await page.getByRole('button', { name: 'Undo' }).click()
  expect(await list()).toBe(n)
  await page.getByRole('button', { name: /^Remove / }).first().click()
  await page.getByRole('button', { name: 'I always have it at home' }).click()
  await expect(page.getByRole('heading', { name: 'Always at home' })).toBeVisible()
  await page.getByRole('button', { name: 'Change amounts' }).click()
  await page.getByRole('button', { name: /^More / }).first().click()
  await fits(page)
  expect((await saved(page)).food.shopping.some((x: { set?: boolean }) => x.set)).toBe(true)
})

test('the meals stand in columns from A to Z', async ({ page }) => {
  await open(page, '/meals', { profile: { ...person, allergies: [], eats: 'all' } })
  await page.getByRole('button', { name: 'See all meals side by side' }).click()
  const all = page.getByRole('region', { name: 'Meals by column' })
  await expect(all.getByRole('heading', { level: 2 })).toHaveText([/^Breakfast/, /^Lunch/, /^Dinner/, /^Sides/, /^Snacks/, /^Desserts/])
  await fits(page)
  await unfold(page, /^Filter/)
  await page.getByRole('group', { name: 'How hard to make' }).getByRole('button', { name: 'Pre-made' }).click()
  await expect(all.getByText(/^Pre-made, /).first()).toBeVisible()
  await expect(all.getByText(/^Easy, /)).toHaveCount(0)
  await fits(page)
  await page.getByRole('group', { name: 'How hard to make' }).getByRole('button', { name: 'Pre-made' }).click()
  await page.getByRole('button', { name: 'All kinds' }).click()
  await page.getByRole('group', { name: 'What kind' }).getByRole('button', { name: /^Sides/ }).click()
  await expect(all).toHaveCount(0)
  await expect(page.getByRole('list', { name: 'Sides' }).getByRole('listitem').first()).toBeVisible()
  await fits(page)
})

test('a chicken taco asks what was on it, and adds it', async ({ page }) => {
  await open(page, '/meal', { profile: { ...person, allergies: [], eats: 'all' } })
  await page.getByRole('textbox').first().fill('chicken taco')
  await page.getByRole('button', { name: /look|find|next/i }).first().click()
  const chips = page.getByRole('group', { name: /on|in/ }).filter({ has: page.getByRole('button', { name: 'Salsa' }) }).first()
  await chips.getByRole('button', { name: 'Salsa' }).click()
  await expect(page.getByRole('button', { name: 'Scan one' })).toBeVisible()
  await fits(page)
  await page.getByRole('button', { name: 'That was all' }).click()
  await expect(page.getByText(/^On the chicken taco/)).toBeVisible()
})

const DAY_OFF = new Date('2026-12-16T10:00:00') // a Wednesday off on a 4 day plan, without falling snow, which is slow with a test clock
test('recovery: ideas from the last workout, a timer, and it is in the log', async ({ page }) => {
  await open(page, '/plan', { sessions: { '2026-12-15': { ...finished.sessions['2026-12-21'], date: '2026-12-15' } }, badgesSeen: ['workouts-1'] }, DAY_OFF)
  await page.getByRole('button', { name: 'Keep going' }).click() // the badge for their first workout
  await page.getByRole('link', { name: 'Recovery and stretching' }).click()
  const rec = page.getByRole('region', { name: 'Recommended for you' })
  await expect(rec.getByText('Best for today')).toBeVisible()
  await expect(rec.getByText(/upper workout\. These moves are for your chest/)).toBeVisible()
  await fits(page)
  // all of them, with both filters together
  const all = page.getByRole('region', { name: 'All recovery options' })
  await all.getByRole('button', { name: /^Legs and hips/ }).click()
  await all.getByRole('button', { name: /^Foam roller/ }).click()
  await expect(all.getByText('1 option', { exact: true })).toBeVisible()
  await fits(page)
  await all.getByRole('button', { name: 'Show all' }).click()
  // every move shows how: our animation, and a real video after a tap
  await all.getByRole('button', { name: 'See the moves of Quick reset' }).click()
  await expect(all.getByRole('button', { name: /^Arm circles demo/ })).toBeVisible()
  await fits(page)
  await all.getByRole('listitem').filter({ hasText: 'Arm circles' }).getByRole('button', { name: 'Bigger, or a real video' }).click()
  await page.getByRole('button', { name: 'Real video', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Watch how-to' })).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await all.getByRole('button', { name: 'Start Quick reset' }).click()
  const run = page.getByRole('dialog', { name: 'Recovery' })
  await expect(run.getByRole('heading', { name: 'Shoulder blade squeezes' })).toBeVisible()
  await fits(page)
  await page.clock.runFor(85_000)
  await run.getByRole('button', { name: 'End', exact: true }).click()
  await expect(run).toBeHidden()
  await expect(page.getByText(/^Done\. \d+ minutes? of recovery/)).toBeVisible()
  const s = await saved(page)
  expect(s.logs.map((l: { activity: string }) => l.activity)).toEqual(['Recovery'])
  expect(s.recovery).toBeUndefined()
})

test('recovery: what feels off changes the ideas, and pain means rest and an adult under 18', async ({ page }) => {
  await open(page, '/recovery', { profile: { ...person, age: 15 } }, DAY_OFF)
  const off = page.getByRole('group', { name: 'Does something feel off?' }), rec = page.getByRole('region', { name: 'Recommended for you' })
  await off.getByRole('button', { name: 'Sore muscles' }).click()
  await page.getByRole('group', { name: 'Where are you sore?' }).getByRole('button', { name: 'Calves' }).click()
  await expect(rec.getByRole('heading', { name: 'For your sore spots' })).toBeVisible()
  await fits(page)
  await page.reload()
  await expect(off.getByRole('button', { name: 'Sore muscles' })).toHaveAttribute('aria-pressed', 'true')
  await off.getByRole('button', { name: 'Something hurts' }).click()
  await expect(page.getByText(/Tell a parent, your coach or another adult/)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Start/ })).toHaveCount(0)
  await fits(page)
})

// two workouts a week from October on, and goals from the summer
const yearState = () => {
  const sessions = Object.fromEntries(Array.from({ length: 24 }, (_, k) => { const d = new Date(2026, 9, 5 + Math.floor(k / 2) * 7 + (k % 2) * 3), date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return [date, { ...finished.sessions['2026-12-21'], date }] }))
  const g = { made: '2026-10-01', due: '2026-12-31' }
  return { sessions, badgesSeen: ['workouts:1', 'workouts:10', 'time:1', 'best', 'weeks:4', 'weeks:12'], prefs: { streaks: false }, goals: [{ ...g, id: 'a', kind: 'workouts', n: 20 }, { ...g, id: 'b', kind: 'workouts', n: 100 }, { ...g, id: 'c', kind: 'own', text: 'Run a mile without stopping', far: 1 }, { ...g, id: 'd', kind: 'weight', kg: 85, from: 80 }] }
}

test('new year: looks back at the goals of last year, then sets new ones', async ({ page }) => {
  await open(page, '/plan', yearState(), new Date('2027-01-04T09:00:00'))
  await page.getByRole('link', { name: 'See my 2026' }).click()
  await expect(page.getByRole('heading', { name: 'Your 2026 in review' })).toBeVisible()
  const card = (name: string) => page.locator('section', { has: page.getByRole('heading', { name }) })
  await expect(card('Goals you reached').getByText('Do 20 workouts')).toBeVisible()
  const going = card('Goals you are getting to')
  await expect(going.getByText('24 of 100 workouts')).toBeVisible()
  await fits(page)
  await going.getByRole('button', { name: 'I did it' }).click() // it counts for the year they look back on
  await expect(card('Goals you reached').getByText('Reached on Dec 31')).toBeVisible()
  await going.getByRole('button', { name: /^Let go: Weigh/ }).click()
  await page.getByRole('button', { name: 'Set my goals for 2027' }).click()
  await page.getByRole('button', { name: /^Do a number of workouts/ }).click()
  await page.getByLabel('Or type your own number').fill('400')
  await expect(page.getByText(/Rest days make you stronger too/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save this goal' })).toBeDisabled()
  await page.getByLabel('Or type your own number').fill('120')
  await fits(page)
  await page.getByRole('button', { name: 'Save this goal' }).click()
  await expect(page.getByText('Do 120 workouts')).toBeVisible()
  await fits(page)
  const s = await saved(page)
  expect(s.goals.map((g: { due: string }) => g.due)).toEqual(['2026-12-31', '2027-12-31', '2026-12-31', '2026-12-31', '2027-12-31'])
  await page.goto('/#/plan')
  await page.getByRole('button', { name: 'See your day' }).click()
  await expect(page.getByText('24 of 100 workouts')).toBeVisible()
  await expect(page.getByText('Your 2026 in review')).toHaveCount(0)
})

test('goals under 18: no body weight, and no weight on the bar', async ({ page }) => {
  await open(page, '/year?y=2026', { ...yearState(), profile: { ...person, age: 15 } }, new Date('2027-01-04T09:00:00'))
  await expect(page.getByText('24 of 100 workouts')).toBeVisible()
  await expect(page.getByText(/^Weigh /)).toHaveCount(0)
  await page.goto('/#/goals?new=1')
  await expect(page.getByRole('button', { name: /^Get stronger on an exercise/ })).toBeVisible()
  for (const name of [/^Lift a certain weight/, /^Reach a body weight/]) await expect(page.getByRole('button', { name })).toHaveCount(0)
  await page.getByRole('button', { name: /^In my own words/ }).click()
  await page.getByLabel('Your goal').fill('Lose 20 pounds')
  await expect(page.getByText(/talk with a parent or your doctor/)).toBeVisible()
  await fits(page)
})

// pull-ups are a goal, and their workouts have none in them
const behind = () => {
  const y = yearState(), g = { made: '2026-10-01', due: '2027-12-31' }
  const sessions = { ...y.sessions, ...Object.fromEntries(['2026-12-28', '2026-12-31'].map((date) => [date, { ...finished.sessions['2026-12-21'], date }])) }
  return { ...y, sessions, programStart: '2026-12-14', planner: { times: {}, slots: {}, asked: { 'review:2026': '2027-01-04', goals: '2026-10-01' }, since: '2026-10-01' }, goals: [{ ...g, id: 'pull', kind: 'reps', n: 12, exId: 'pull-up', from: 5 }] }
}
test('a goal that is behind: offers an extra workout, on a day they pick', async ({ page }) => {
  await open(page, '/plan', behind(), new Date('2027-01-04T09:00:00'))
  const card = page.locator('section', { hasText: 'Help with a goal' })
  await answer(page, 'Help with a goal')
  await expect(card.getByText('had no pull-up in them')).toBeVisible()
  await fits(page)
  const day = card.getByRole('group', { name: 'Which day?' }).getByRole('button').last(), name = (await day.textContent())!
  await day.click()
  await card.getByRole('button', { name: 'Add it to my week' }).click()
  await expect(page.getByText('+ Extra')).toHaveCount(1)
  await expect(card).toHaveCount(0)
  const date = Object.keys((await saved(page)).planner.boosts)[0]
  await page.goto('/#/goals')
  await expect(page.getByText(`Extra planned: ${name}`)).toBeVisible()
  await fits(page)
  // on that day
  await page.clock.setFixedTime(new Date(`${date}T09:00:00`))
  await page.goto('/#/workout'); await page.reload()
  await expect(page.getByText('Extra for your goal')).toBeVisible()
  await fits(page)
})
test('a goal that is behind, under 14: no extra lifting', async ({ page }) => {
  await open(page, '/goals', { ...behind(), profile: { ...person, age: 12 } }, new Date('2027-01-04T09:00:00'))
  await expect(page.getByText('12 clean reps of Pull-up')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Help me get there' })).toHaveCount(0)
})

test('a Kroger cart: hidden at first, then sign in, pick a store, check the list and add it', async ({ page, baseURL }) => {
  const sent: { path: string; body: any }[] = [], food = (n: number, name: string, more = {}) => ({ upc: String(n).padStart(13, '0'), name, size: '1 gal', price: 3.49, ...more })
  await page.route('https://muscle-app.dancooperre.workers.dev/kroger/**', async (r) => {
    const u = new URL(r.request().url()), path = u.pathname.slice(7), headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' }
    // a page that goes on by itself: WebKit can not be given a made-up redirect
    if (path === '/start') return r.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(`${baseURL}/#/kroger?state=${u.searchParams.get('state')}&key=locked`)})</script>` })
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers })
    const body = r.request().postDataJSON(); sent.push({ path, body })
    return r.fulfill({ headers, json: path === '/stores' ? { stores: [{ id: '01400943', name: 'Kroger Test Street', address: '1 Test Street, Testville, OH' }] }
      : path === '/find' ? { found: body.words.map((w: string) => (w === 'milk' ? [food(1, 'Kroger 2% Milk', { promo: 2.99 }), food(2, 'Whole Milk')] : [])) } : { out: 'yes' } })
  })
  await open(page, '/shopping', { food: { days: {}, favs: [], shopping: [{ id: 'a', name: 'Milk' }, { id: 'b', name: 'Dragon fruit' }] } })
  await expect(page.getByRole('heading', { name: 'Send my list' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Fill my Kroger cart' })).toHaveCount(0)
  await page.goto('/#/kroger')
  await expect(page.getByText('Not open yet')).toBeVisible()
  await page.goto('/#/kroger?test=1')
  await fits(page)
  await page.getByRole('button', { name: 'Sign in to Kroger' }).click()
  await page.getByLabel('ZIP code').fill('45202')
  expect(page.url()).not.toContain('key=')
  await page.getByRole('button', { name: 'Find', exact: true }).click()
  await page.getByRole('button', { name: /Kroger Test Street/ }).click()
  await expect(page.getByText('Kroger 2% Milk')).toBeVisible()
  await expect(page.getByText('Nothing found')).toBeVisible()
  await page.getByRole('button', { name: 'Change Milk' }).click()
  await page.getByRole('button', { name: /Whole Milk/ }).click()
  await page.getByRole('button', { name: 'More Milk' }).click()
  await expect(page.getByText('1 of 2 things, about $6.98')).toBeVisible()
  await fits(page)
  await page.getByRole('button', { name: 'Add to my Kroger cart' }).click()
  await expect(page.getByText('1 thing is in your Kroger cart')).toBeVisible()
  expect(sent.at(-1)).toEqual({ path: '/add', body: { key: 'locked', items: [{ upc: '0000000000002', n: 2 }], mode: 'PICKUP' } })
  await page.getByRole('button', { name: 'Tick them off my list' }).click()
  await expect(page.getByRole('checkbox', { name: /Milk/ })).toBeChecked()
  expect(JSON.stringify(await saved(page))).not.toContain('locked') // the key is never in what a backup holds
})

test('Kroger prices show by themselves on the list and while typing', async ({ page }) => {
  const food = (n: number, name: string, price: number) => ({ upc: String(n).padStart(13, '0'), name, size: '1 gal', price, aisle: { name: `Aisle ${n * 4}`, n: n * 4, side: 'L', bay: 3 } }), asked: string[] = []
  await page.route('https://muscle-app.dancooperre.workers.dev/kroger/**', async (r) => {
    const path = new URL(r.request().url()).pathname.slice(7), headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' }
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers })
    if (path === '/stores') return r.fulfill({ headers, json: { stores: [{ id: '01400943', name: 'Kroger Test Street', address: '1 Test Street' }] } })
    const { words } = r.request().postDataJSON(); asked.push(...words)
    return r.fulfill({ headers, json: { found: words.map((w: string) => (w === 'milk' ? [food(1, 'Whole Milk', 3.49), food(2, 'Skim Milk', 2.25)] : w === 'honey' ? [food(3, 'Clover Honey', 5)] : [])) } })
  })
  await open(page, '/kroger?test=1', { food: { days: {}, favs: [], shopping: [{ id: 'a', name: 'Milk' }, { id: 'b', name: 'Dragon fruit' }] } })
  await expect(page.getByRole('button', { name: 'Sign in to Kroger' })).toBeVisible()
  await page.goto('/#/shopping')
  await expect(page.getByText('Where do you shop most?')).toBeVisible(); await fits(page)
  await page.getByRole('button', { name: 'Another store' }).click()
  await page.getByLabel('Name of your store').fill('Corner Market'); await fits(page)
  await page.getByRole('button', { name: /^Corner Market/ }).click()
  await expect(page.getByText('Your store: Corner Market')).toBeVisible(); await fits(page)
  await expect(page.getByRole('link', { name: 'Find it near me' })).toHaveAttribute('href', /google\.com\/maps.*Corner%20Market/)
  await page.getByRole('button', { name: 'Shop somewhere else' }).click()
  await page.getByRole('button', { name: 'Another store' }).click()
  await page.getByLabel('Name of your store').fill('ralph'); await page.getByRole('button', { name: /^Ralphs/ }).click()
  await expect(page.getByLabel('ZIP code')).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Shop somewhere else' }).click()
  await page.getByRole('button', { name: 'Kroger (recommended)' }).click()
  await page.getByLabel('ZIP code').fill('45202'); await page.getByRole('button', { name: 'Find', exact: true }).click()
  await page.getByRole('button', { name: /Kroger Test Street/ }).click()
  await expect(page.getByText('$3.49 at Kroger Test Street')).toBeVisible(); await fits(page)
  await page.getByRole('button', { name: /at Kroger for Milk/ }).click()
  await page.getByRole('button', { name: /Skim Milk/ }).click()
  await expect(page.getByText('$2.25 at Kroger Test Street')).toBeVisible()
  await page.getByLabel('Add to the list').fill('honey')
  await page.getByRole('button', { name: /Clover Honey/ }).click()
  await expect(page.getByText('$7.25 at Kroger Test Street')).toBeVisible(); await fits(page)
  expect(asked.filter((w) => w === 'milk')).toHaveLength(1)
  await page.getByRole('button', { name: /show the aisles/ }).click()
  await expect(page.getByText('3 of 3 left. Go to: Aisle 8')).toBeVisible(); await fits(page)
  await page.getByRole('dialog').getByRole('checkbox', { name: /^Milk/ }).click()
  await expect(page.getByText('2 of 3 left. Go to: Aisle 12')).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Hide Kroger prices' }).click()
  await expect(page.getByRole('button', { name: 'Show Kroger prices' })).toBeVisible()
})

test('a full phone says so, and old workouts get smaller without losing a set', async ({ page }) => {
  const old = { ...finished.sessions['2026-12-21'], date: '2026-09-01' }
  const why = 'You hit every rep and rated it Easy twice.'
  await open(page, '/progress', { sessions: { '2026-09-01': { ...old, exercises: old.exercises.map((e) => ({ ...e, why })) } }, badgesSeen: ['workouts:1'] })
  await expect(page.locator('h1').first()).toBeVisible()
  await expect.poll(async () => JSON.stringify((await saved(page)).sessions)).not.toContain(why)
  expect((await saved(page)).sessions['2026-09-01'].exercises[0].sets).toMatchObject([{ reps: 8, kg: 61.235 }])
  await expect(page.getByText('Your phone has no room left for this app')).toHaveCount(0)
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError') } })
  await page.goto('/#/more?part=look')
  await unfold(page, 'Units')
  await page.getByRole('button', { name: /^Metric/ }).first().click()
  await expect(page.getByText('Your phone has no room left for this app')).toBeVisible()
  await fits(page)
})

test('a watch: who can connect, every minute, exact sleep, ask after a short night, and disconnect', async ({ page, baseURL }) => {
  const day = (n: number) => { const d = new Date(NOW); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
  const sent: string[] = []
  await page.route('https://muscle-app.dancooperre.workers.dev/tracker/**', async (r) => {
    const u = new URL(r.request().url()), path = u.pathname.slice('/tracker/google'.length), headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' }
    sent.push(path)
    if (path === '/start') return r.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(`${baseURL}/#/tracker?state=${u.searchParams.get('state')}&key=locked`)})</script>` })
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers })
    return r.fulfill({ headers, json: path === '/stop' ? { gone: true } : path === '/minutes' ? { beats: Array.from({ length: 1440 }, (_, m) => m).filter((m) => m < 600 || m > 660).map((m) => { const d = new Date(JSON.parse(r.request().postData()!).a * 1000); d.setMinutes(m); return [d.getTime() / 1000, m === 1083 ? 151 : m < 510 ? 52 + (m % 4) : 72 + Math.round(9 * Math.sin(m / 25)) + (m % 5)] }) } : { missing: [], since: 0, parts: Array.from({ length: 48 }, (_, k) => { const d = new Date(NOW); d.setDate(d.getDate() - 1); d.setHours(0, k * 30, 0, 0); return k === 20 || k === 21 ? { t: d.getTime() / 1000, s: 0 } : { t: d.getTime() / 1000, h: k < 17 ? 52 + (k % 3) : k === 36 ? 141 : 70 + (k % 7) * 3, s: k < 17 ? 0 : k * 21 } }), workouts: [{ date: day(-1), at: '18:00', name: 'Run', mins: 30, avg: 141 }], days: [{ date: day(-1), rest: 54, hrv: 48, avg: 71, low: 48, high: 152, steps: 8430 }],
      nights: [{ date: day(-1), bed: '23:42', up: '08:45', mins: 512, deep: 80, rem: 100, light: 332, awake: 31 }, { date: day(0), bed: '01:10', up: '06:00', mins: 250, deep: 50, rem: 50, light: 150, awake: 40 }] } })
  })
  await open(page, '/tracker', {})
  await expect(page.getByText('Still in testing.')).toBeVisible(); await expect(page.getByText('How often you get a new heart rate')).toBeVisible()
  // no watch: the same by hand, to the minute
  await page.getByRole('button', { name: 'Type in a day' }).click()
  await page.getByLabel('Day', { exact: true }).fill(day(-2))
  await page.getByLabel('Went to bed').fill('22:41'); await page.getByLabel('Got up').fill('07:03')
  await expect(page.getByLabel('Minutes', { exact: true })).toHaveValue('7')
  await page.getByLabel('Minutes', { exact: true }).selectOption('2')
  await page.getByLabel('Resting heart rate').fill('900'); await expect(page.getByRole('alert')).toContainText('between 25 and 200')
  await page.getByLabel('Resting heart rate').fill('57'); await page.getByLabel('Steps').fill('6,120'); await fits(page)
  await page.screenshot({ path: 'test-results/tracker-typed.png', fullPage: true })
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText(/Slept 8 h 2 min, from 10:41/)).toBeVisible()
  await expect(page.getByText('Resting heart rate 57')).toBeVisible(); await expect(page.getByText('6,120 steps')).toBeVisible(); await fits(page)
  await page.goto('/#/tracker')
  await expect(page.getByRole('heading', { name: 'What we read' })).toBeVisible(); await fits(page)
  await page.getByRole('button', { name: 'Agree and sign in with Google' }).click()
  await expect(page.getByText('4 h 10 min', { exact: true })).toBeVisible()
  await expect(page.getByText(/Slept 8 h 32 min, from 11:42/)).toBeVisible()
  await expect(page.getByText('8,430 steps')).toBeVisible()
  expect(page.url()).not.toContain('key='); await fits(page)
  // the day by the minute
  await expect(page.getByRole('heading', { name: 'All day long' })).toBeVisible()
  await page.getByRole('button', { name: 'Earlier day' }).click()
  await page.getByRole('slider', { name: 'Time of the day' }).fill('1083')
  await expect(page.getByText('6:03 PM: heart rate 151, 756 steps this half hour')).toBeVisible()
  await page.screenshot({ path: 'test-results/tracker-connected.png', fullPage: true })
  await page.goto('/#/progress?part=body')
  await page.getByRole('button', { name: 'Earlier week' }).click()
  await expect(page.getByText('8:32')).toBeVisible(); await fits(page)
  await page.goto('/#/plan')
  await answer(page, 'Your tracker says you slept')
  await expect(page.getByText(/Your tracker says you slept 4 h 10 min/).first()).toBeVisible(); await fits(page)
  await page.getByRole('button', { name: 'No, keep it all' }).first().click()
  await expect(page.getByText(/Your tracker says you slept/)).toHaveCount(0)
  expect(JSON.stringify(await saved(page))).not.toContain('locked') // the key is never in what a backup holds
  await page.goto('/#/tracker')
  await page.getByRole('button', { name: 'Disconnect my watch' }).click()
  await page.getByRole('button', { name: 'Disconnect and delete it all' }).click()
  await expect(page.getByRole('button', { name: 'Agree and sign in with Google' })).toBeVisible()
  expect(sent).toContain('/stop'); expect(JSON.stringify(await saved(page))).not.toMatch(/8430|4\.1666/); expect(JSON.stringify(await saved(page))).toContain('6120') // what they typed stays
})
test('a watch can not be connected under 18 yet, typing can', async ({ page }) => {
  await open(page, '/tracker', { profile: { ...person, age: 16, birth: undefined } })
  await expect(page.getByText('Connecting a watch is open from 18 for now')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Agree and sign in with Google' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Type in a day' })).toBeVisible(); await fits(page)
})
test('a regular heartbeat without a watch: tap a pulse, and get a pace for cardio', async ({ page }) => {
  const day = (n: number) => { const d = new Date(NOW); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
  await open(page, '/tracker', { numbers: Object.fromEntries([1, 2, 3, 4].map((n) => [day(-n), { rest: 60, steps: 7000 }])) })
  await expect(page.getByText('1 more day with your resting heart rate')).toBeVisible(); await fits(page)
  await page.getByRole('button', { name: 'Measure it now, no watch' }).click()
  // just moved: saved on its own, never as the regular one
  await expect(page.getByText('Did you just move, or are you moving now?')).toBeVisible(); await fits(page)
  await page.screenshot({ path: 'test-results/heart-moved.png' })
  await page.getByRole('button', { name: /^I just finished/ }).click()
  await expect(page.getByText('does not count for your regular heartbeat')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save as heart rate while active' })).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Measure it now, no watch' }).click()
  await page.getByRole('button', { name: /^No, I am resting/ }).click()
  const beat = page.getByRole('button', { name: 'Tap with each beat' })
  await beat.evaluate((el) => { for (let i = 0; i < 20; i++) { const e = new PointerEvent('pointerdown', { bubbles: true, button: 0 }); Object.defineProperty(e, 'timeStamp', { value: 1000 + i * 1000 }); el.dispatchEvent(e) } })
  for (let i = 0; i < 20 && await page.getByText(/more taps/).count(); i++) await page.waitForTimeout(20)
  await fits(page)
  await page.screenshot({ path: 'test-results/heart-tap.png' })
  await page.getByRole('button', { name: "Save as today's resting heart rate" }).click()
  await expect(page.getByText('60 beats a minute')).toBeVisible(); await expect(page.getByText('Your pace for cardio')).toBeVisible(); await expect(page.getByText('7,000', { exact: true })).toBeVisible(); await fits(page)
  await page.screenshot({ path: 'test-results/heart-regular.png', fullPage: true })
})
test('a faster heart this morning is a question on Plan, and changes nothing by itself', async ({ page }) => {
  const day = (n: number) => { const d = new Date(NOW); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
  await open(page, '/plan', { numbers: Object.fromEntries([0, 1, 2, 3, 4, 5].map((n) => [day(-n), { rest: n ? 60 : 72 }])) })
  await answer(page, 'Your heart beats faster than normal today'); await fits(page)
  await page.screenshot({ path: 'test-results/heart-ask.png' })
  await page.getByRole('button', { name: 'Yes, one set less' }).click()
  await expect(page.getByText('Your heart beats faster than normal today')).toHaveCount(0)
  expect(JSON.stringify(await saved(page))).toContain('"heart":"easy"')
})
test('the simple Plan: a name opens it, a box checks it off, and one + logs the rest', async ({ page }) => {
  await open(page, '/plan', { profile: { ...person, allergies: undefined, eats: undefined } })
  const list = page.locator('section').filter({ hasText: "Today's list" })
  const work = list.getByRole('checkbox').first()
  await work.click()
  await expect(work).toBeChecked()
  await page.getByRole('button', { name: 'Keep going' }).click() // the badge for their first workout
  await work.click()
  await expect(work).not.toBeChecked()
  await list.getByRole('link').first().click()
  await expect(page).toHaveURL(/#\/workout/)
  await page.goto('/#/plan')
  // the questions wait behind one line, one at a time
  await answer(page)
  await expect(page.getByRole('region', { name: 'Needs your answer' }).locator('section:visible')).toHaveCount(1)
  await fits(page)
  await add(page, 'Food')
  for (const name of ['Scan a food', 'Meal', 'Snack or dessert', 'Drink or one food', 'Shake']) await expect(page.getByRole('dialog').getByRole('button', { name })).toBeVisible()
  await fits(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Shake' }).click()
  await expect(page).toHaveURL(/#\/shake/)
  // nobody has to scroll far
  await page.goto('/#/plan')
  await expect(list).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollHeight / innerHeight)).toBeLessThan(5)
})
test('what they moved or hid on Plan stays that way', async ({ page }) => {
  await open(page, '/plan', { look: { hidden: ['list'], order: ['week', 'tracker', 'today'] } })
  await expect(page.getByRole('button', { name: 'See your day' })).toBeVisible()
  await expect(page.getByText("Today's list")).toHaveCount(0)
  const y = async (s: string) => (await page.locator(`[data-help="${s}"]`).first().boundingBox())!.y
  expect(await y('strip')).toBeLessThan(await y('today'))
})

test('the settings: behind the gear on every tab, in 6 buttons, with a search that finds anything', async ({ page }) => {
  await open(page, '/plan', {})
  for (const path of ['/plan', '/workout', '/exercises', '/eat', '/progress']) {
    await page.goto(`/#${path}`)
    await page.locator('header').getByRole('link', { name: 'Settings' }).click()
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`#${path}$`))
  }
  await page.goto('/#/more')
  for (const [name, inside] of [['My plan', 'Your name'], ['Workouts', 'Gym mode'], ['Look', 'Appearance'], ['Reminders', 'Test reminder'], ['My data', 'Export'], ['Help', 'Privacy policy']]) {
    await page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
    await expect(page.getByText(inside).first()).toBeVisible()
    await fits(page)
    await page.getByRole('button', { name: 'Settings', exact: true }).or(page.getByRole('button', { name: 'Back', exact: true })).first().click()
  }
  await page.getByRole('searchbox').fill('backup')
  await page.getByRole('button', { name: /^My data/ }).click()
  await expect(page.getByRole('button', { name: /Export/ }).first()).toBeVisible()
})

test('the walkthrough finds everything it points at, from the first tab to the last setting', async ({ page }) => {
  await open(page, '/help', {})
  await page.getByRole('button', { name: /walkthrough/i }).first().click()
  const box = page.getByRole('dialog'), ring = box.locator('div.border-accent')
  const count = Number((await box.getByText(/^\d+ of \d+$/).textContent())!.split(' of ')[1])
  for (let i = 1; i <= count; i++) {
    await expect(box.getByText(`${i} of ${count}`, { exact: true })).toBeVisible()
    const title = await box.getByRole('heading').textContent()
    if (title !== 'Maxes') await expect(ring, `${title} is not on the screen`).toBeVisible()
    if (i < count) await box.getByRole('button', { name: 'Next' }).click()
  }
})

test("I'm at the gym opens today's workout ready to start, and later goes right back into it", async ({ page }) => {
  await open(page, '/plan', {})
  await fits(page)
  await page.getByRole('link', { name: "I'm at the gym" }).click()
  const start = page.getByRole('dialog', { name: 'Before you start' }), bars = start.getByRole('button', { name: 'Safety bars' })
  await fits(page)
  await start.getByRole('button', { name: /^Looks good/ }).click()
  if (await bars.isVisible()) { await bars.click(); await start.getByRole('button', { name: /^Looks good/ }).click() }
  await expect(page.getByRole('dialog', { name: 'Gym mode' })).toBeVisible()
  expect((await saved(page)).sessions['2026-12-21']).toMatchObject({ started: true, gymOn: true })
  await page.goto('./#/plan')
  await page.getByRole('link', { name: 'Keep going' }).click()
  await expect(page.getByRole('dialog', { name: 'Gym mode' })).toBeVisible()
  await expect(page).not.toHaveURL(/go=/)
})
test("I'm at the gym asks the health question first, and Back stays closed after a reload", async ({ page }) => {
  await open(page, '/plan', { health: undefined, profile: { ...person, age: 15 } })
  await page.getByRole('link', { name: "I'm at the gym" }).click()
  await expect(page.getByRole('dialog', { name: 'Health check' })).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Start gym mode' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
test('the start workout shortcut works on a rest day', async ({ page }) => {
  await open(page, '/workout?go=1', {}, REST)
  await expect(page.getByRole('button', { name: /^Looks good/ })).toBeVisible()
  expect((await saved(page)).moves).toEqual({})
})
test('someone who trains at home reads Start workout, never gym', async ({ page }) => {
  await open(page, '/plan', { profile: { ...person, trainAt: 'home' } })
  await expect(page.getByRole('link', { name: 'Start workout', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: "I'm at the gym" })).toHaveCount(0)
})
test('numbers from a scale are typed in once, and show next to weight by week, month, year and total', async ({ page }) => {
  await open(page, '/progress', { weights: { '2026-11-20': 79, '2026-12-14': 80 }, scale: { fat: { '2026-11-20': 19, '2026-12-14': 18.5 } } })
  await page.getByRole('link', { name: 'Add numbers' }).click()
  await page.getByLabel('Weight', { exact: true }).fill('178'); await page.getByLabel('Body fat', { exact: true }).fill('18')
  // this scale shows muscle in percent
  await page.getByRole('button', { name: /^Muscle mass is in lb/ }).click(); await page.getByLabel('Muscle mass', { exact: true }).fill('78')
  await page.getByLabel('Visceral fat', { exact: true }).fill('99'); await fits(page)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('This does not look right.')).toBeVisible(); await expect(page.getByLabel('Visceral fat', { exact: true })).toBeFocused()
  await page.getByLabel('Visceral fat', { exact: true }).fill('7'); await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page).toHaveURL(/progress/)
  const s = await saved(page), day = '2026-12-21'
  expect(s.weights[day]).toBeCloseTo(80.74, 1); expect(s.scale.fat[day]).toBe(18); expect(s.scale.visceral[day]).toBe(7); expect(s.scale.muscle[day]).toBeCloseTo(62.98, 1)
  await expect(page.getByText('Common for men aged 20 to 39: 8 to 20%.')).toBeVisible()
  const span = page.getByRole('group', { name: 'Body fat: time shown' })
  await expect(span.getByRole('button')).toHaveCount(4)
  await span.getByRole('button', { name: /^Total/ }).click(); await expect(page.getByRole('img', { name: /^Body fat, Since/ })).toBeVisible(); await fits(page)
  await page.getByRole('group', { name: 'Number shown' }).getByRole('button', { name: 'Muscle mass' }).click()
  await expect(page.getByText('138.8 lb')).toBeVisible()
  // the other unit is remembered
  await page.goto('/#/scale?day=2026-12-20'); await expect(page.getByRole('button', { name: /^Muscle mass is in percent/ })).toBeVisible()
})
test('under 18 scale numbers have no range, no goal and nothing made for adults', async ({ page }) => {
  await open(page, '/scale', { profile: { ...person, age: 15 }, scale: { fat: { '2026-12-14': 15 }, visceral: { '2026-12-14': 3 } } })
  await page.getByRole('button', { name: 'What do these numbers mean?' }).click()
  await expect(page.getByText('there is no number to aim for')).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/Common for|healthy|Visceral|BMR|Metabolic/); await fits(page)
  await page.goto('/#/progress'); await expect(page.getByRole('heading', { name: 'From your scale' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Number shown' }).getByRole('button')).toHaveText(['Body fat'])
  await expect(page.locator('main')).not.toContainText('Common for')
})

/** A made-up scale app: tiles with the number above its name. */
const scaleShot = (page: Page, cells: string[][]) => page.evaluate((cells) => {
  const v = document.createElement('canvas'); v.width = 1170; v.height = 1500
  const x = v.getContext('2d')!
  x.fillStyle = '#fff'; x.fillRect(0, 0, 1170, 1500); x.fillStyle = '#223'; x.textAlign = 'center'
  cells.forEach(([name, n], i) => { const at = 195 + (i % 3) * 390, y = 250 + Math.floor(i / 3) * 260; x.font = 'bold 66px sans-serif'; x.fillText(n, at, y); x.font = '36px sans-serif'; x.fillText(name, at, y + 70) })
  return v.toDataURL('image/png').split(',')[1]
}, cells)
test('a screenshot of a scale app fills in the scale numbers, on the phone, and nothing is saved before Save', async ({ page }) => {
  await open(page, '/scale', {})
  const out: string[] = [], shot = async (cells: string[][]) => page.getByLabel("Choose a screenshot of your scale's app").setInputFiles({ name: 'scale.png', mimeType: 'image/png', buffer: Buffer.from(await scaleShot(page, cells), 'base64') })
  page.on('request', (r) => { if (r.method() !== 'GET' || !/^(blob:|data:|http:\/\/localhost|http:\/\/127)/.test(r.url())) out.push(r.url()) })
  await shot([['Steps', '9,120'], ['Distance', '4.1 mi']])
  await expect(page.getByText('We could not find scale numbers on that picture.')).toBeVisible({ timeout: 60000 })
  await shot([['Weight', '178.2 lb'], ['BMI', '25.4'], ['Body Fat', '18.2%'], ['Visceral Fat', '7'], ['Muscle Mass', '77.7%'], ['Skeletal Muscle', '52.8%']])
  await expect(page.getByText('We filled in 6 numbers.')).toBeVisible({ timeout: 60000 })
  for (const [name, v] of [['Weight', '178.2'], ['BMI', '25.4'], ['Body fat', '18.2'], ['Visceral fat', '7'], ['Muscle mass', '77.7'], ['Skeletal muscle', '52.8']]) await expect(page.getByLabel(name, { exact: true })).toHaveValue(v)
  await fits(page); expect((await saved(page)).scale?.fat).toBeUndefined(); expect(out).toEqual([])
  await page.getByRole('button', { name: 'Save', exact: true }).click(); await expect(page).toHaveURL(/progress/)
  const s = await saved(page); expect(s.scale.fat['2026-12-21']).toBe(18.2); expect(s.scale.muscle['2026-12-21']).toBeCloseTo(62.8, 1)
})
