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
async function open(page: Page, path: string, state?: object) {
  await page.clock.install({ time: NOW })
  if (state) {
    await page.addInitScript((s) => { if (!localStorage.getItem('muscle-app')) localStorage.setItem('muscle-app', s) },
      JSON.stringify({ state: { done: true, units: 'imperial', unitsSet: true, step: 0, programStart: '2026-12-07', strength: {}, profile: person, help: { asked: 'no', tips: TIPS, seen: 999 }, ...state }, version: 7 }))
  }
  await page.goto(`/#${path}`)
}
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('muscle-app')!).state)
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
  for (let i = 0; i < 14 && !page.url().includes('/plan'); i++) {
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
  await expect(page).toHaveURL(/\/plan/)
  await expect(page.getByText('Hey Sam')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Hey Sam')).toBeVisible()
  expect((await saved(page)).profile.name).toBe('Sam')
})

const CIRCUIT = ['Exercise,Rd 1,Rd 2,Rd 3,Notes', 'Goblet squat,12,12,12,Chest up', 'Push-up,10,10,10,', 'Dumbbell row,10,10,10,', 'Lateral raise,12,12,12,'].join('\n')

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

test('closing the app during a rest loses nothing', async ({ page }) => {
  await open(page, '/workout', {})
  await page.getByRole('button', { name: 'Start in list view' }).click()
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

test('the shake builder counts as you move a slider', async ({ page }) => {
  await open(page, '/shake', {})
  await fits(page)
  const oats = page.getByRole('slider').first()
  const before = await page.locator('main').innerText()
  await oats.focus()
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight')
  await expect.poll(() => page.locator('main').innerText()).not.toBe(before)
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

test('settings save, and every page fits the screen', async ({ page }) => {
  await open(page, '/more', {})
  await page.getByRole('button', { name: 'Light', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  for (const path of ['/plan', '/workout', '/eat', '/progress', '/help', '/checkin', '/mine', '/log', '/scan', '/exercises', '/body', '/credits', '/recipes', '/meals', '/form', '/code', '/more']) {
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

test('one yes, and the Sunday plan goes in Google Calendar', async ({ page }) => {
  const added: string[] = []
  // a pretend Google: nothing leaves this computer
  await page.route('https://accounts.google.com/gsi/client', (r) => r.fulfill({ contentType: 'text/javascript', body: "window.google={accounts:{oauth2:{initTokenClient:(c)=>({requestAccessToken(){c.callback({access_token:'t'})}})}}}" }))
  await page.route('https://www.googleapis.com/**', (r) => {
    if (r.request().url().endsWith('/events')) added.push(r.request().postDataJSON().summary)
    return r.fulfill({ json: { id: `e${added.length}` } })
  })
  await open(page, '/checkin', { profile: { ...person, calendar: 'google' } })
  await page.getByLabel('Add my workouts to my Google Calendar every Sunday').check()
  await fits(page)
  await page.getByRole('button', { name: 'Use this plan for next week' }).click()
  await expect(page).toHaveURL(/plan/)
  expect(added).toHaveLength(4)
  expect((await saved(page)).planner.autoCal).toBe(true)
  // and from Settings, without looking for next week: this week is new, next week is only updated
  await page.goto('/#/more')
  await page.getByRole('button', { name: /workouts (to|in) Google Calendar/ }).click()
  await expect(page.getByText('8 workouts added to your Google Calendar.')).toBeVisible()
  expect(added).toHaveLength(8)
  await fits(page)
})
