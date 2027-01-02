import { Suspense, lazy, useEffect } from 'react'
import Toast from './components/Toast'
import RoomCard from './components/RoomCard'
import { TEST } from './lib/simple'
import { HashRouter, MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary'
import TabBar from './components/TabBar'
import Festive from './components/Festive'
import FixedCard from './components/FixedCard'
import { UpdateBanner } from './components/UpdateApp'
import Home from './pages/Home'
import Quiz from './pages/Quiz'
import { useStore } from './store'
import { takeTaps, withTaps } from './lib/lockcard'

const Tour = lazy(() => import('./components/Tour'))
const Celebrate = lazy(() => import('./components/Celebrate'))
const MyWorkouts = lazy(() => import('./pages/MyWorkouts'))
const Buy = lazy(() => import('./pages/Buy'))
const Goals = lazy(() => import('./pages/Goals'))
const Year = lazy(() => import('./pages/Year'))
const Vest = lazy(() => import('./pages/Vest'))
const History = lazy(() => import('./pages/History'))
const Sleep = lazy(() => import('./pages/Sleep'))
const Calendar = lazy(() => import('./pages/Calendar'))
const Safety = lazy(() => import('./pages/Safety'))
const Maxes = lazy(() => import('./pages/Maxes'))
const Badges = lazy(() => import('./pages/Badges'))
const Story = lazy(() => import('./pages/Story'))
const Help = lazy(() => import('./pages/Help'))
const ReminderSync = lazy(() => import('./components/ReminderSync'))
const LinkSync = lazy(() => import('./components/LinkSync'))
const Plan = lazy(() => import('./pages/Plan'))
const More = lazy(() => import('./pages/More'))
const Checkin = lazy(() => import('./pages/Checkin'))
const Workout = lazy(() => import('./pages/Workout'))
const OwnDay = lazy(() => import('./pages/OwnDay'))
const MyPlan = lazy(() => import('./pages/MyPlan'))
const Eat = lazy(() => import('./pages/Eat'))
const ShakeBuilder = lazy(() => import('./pages/ShakeBuilder'))
const Shopping = lazy(() => import('./pages/Shopping'))
const KrogerPage = lazy(() => import('./pages/Kroger'))
const TrackerPage = lazy(() => import('./pages/Tracker'))
const TrackerSync = lazy(() => import('./components/TrackerSync'))
const Checks = lazy(() => import('./pages/Checks'))
const MealLog = lazy(() => import('./pages/MealLog'))
const Log = lazy(() => import('./pages/Log'))
const Scan = lazy(() => import('./pages/Scan'))
const Compare = lazy(() => import('./pages/Compare'))
const Meals = lazy(() => import('./pages/Meals'))
const Snacks = lazy(() => import('./pages/Snacks'))
const Recipes = lazy(() => import('./pages/Recipes'))
const Family = lazy(() => import('./pages/Family'))
const Ahead = lazy(() => import('./pages/Ahead'))
const Credits = lazy(() => import('./pages/Credits'))
const Abs = lazy(() => import('./pages/Abs'))
const Recovery = lazy(() => import('./pages/Recovery'))
const Exercises = lazy(() => import('./pages/Exercises'))
const FormCheck = lazy(() => import('./pages/FormCheck'))
const Code = lazy(() => import('./pages/Code'))
const Trim = lazy(() => import('./pages/Trim'))
const DemoCheck = import.meta.env.DEV ? lazy(() => import('./pages/DemoCheck')) : undefined
const Feedback = lazy(() => import('./pages/Feedback'))
const Plans = lazy(() => import('./pages/Plans'))
const FullPlanPage = lazy(() => import('./pages/FullPlan'))
const ResultsPage = lazy(() => import('./pages/Results'))
const SportPage = lazy(() => import('./pages/Sport'))
const TestPeople = lazy(() => import('./components/TestPeople'))
const MakeMeal = lazy(() => import('./pages/MakeMeal'))
const HomeScreen = lazy(() => import('./pages/HomeScreen'))
const AddOnAsk = lazy(() => import('./components/AddOns'))
const MenuKeeper = lazy(() => import('./components/MenuKeeper'))
const GlanceSync = lazy(() => import('./components/GlanceSync'))
const Holidays = lazy(() => import('./pages/Holidays'))
const LookPage = lazy(() => import('./pages/Look'))
const Body = lazy(() => import('./pages/Body'))
const Scale = lazy(() => import('./pages/Scale'))
const Progress = lazy(() => import('./pages/Progress'))
const Answers = lazy(() => import('./pages/Answers'))

function Shell() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname]) // a new page starts at the top
  useEffect(() => {
    const look = () => { if (document.visibilityState === 'visible') useStore.getState().refreshAge() }
    look(); useStore.getState().slim()
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])
  // sets they did from the lock screen are logged the moment the app is back
  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== 'visible') return
      void takeTaps((key, taps) => useStore.getState().updateSession(key, (s) => withTaps(s, taps, Date.now())))
    }
    back()
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [])
  const showTabs = pathname !== '/' && pathname !== '/quiz'
  return (
    <>
      {pathname !== '/quiz' && <Festive pile={showTabs} />}
      <RoomCard />
      {pathname !== '/quiz' && <><UpdateBanner /><FixedCard /></>}
      <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/quiz" element={<Quiz />} />
        <Route path="/plan" element={<Plan />} />
        <Route path="/answers" element={<Answers />} />
        <Route path="/checkin" element={<Checkin />} />
        <Route path="/workout" element={<Workout />} />
        <Route path="/feedback" element={<Feedback />} />
        <Route path="/plans" element={<Plans />} />
        <Route path="/sport" element={<SportPage />} />
        <Route path="/full-plan" element={<FullPlanPage />} />
        <Route path="/results" element={<ResultsPage />} />
        <Route path="/day" element={<OwnDay />} />
        <Route path="/mine" element={<MyPlan />} />
        <Route path="/workouts" element={<MyWorkouts />} />
        <Route path="/eat" element={<Eat />} />
        <Route path="/shake" element={<ShakeBuilder />} />
        <Route path="/shopping" element={<Shopping />} />
        <Route path="/kroger" element={<KrogerPage />} />
        <Route path="/tracker" element={<TrackerPage />} />
        <Route path="/checks" element={<Checks />} />
        <Route path="/meal" element={<MealLog />} />
        <Route path="/make" element={<MakeMeal />} />
        <Route path="/log" element={<Log />} />
        <Route path="/scan" element={<Scan />} />
        <Route path="/compare" element={<Compare />} />
        <Route path="/meals" element={<Meals />} />
        <Route path="/snacks" element={<Snacks />} />
        <Route path="/recipes" element={<Recipes />} />
        <Route path="/family" element={<Family />} />
        <Route path="/ahead" element={<Ahead />} />
        <Route path="/credits" element={<Credits />} />
        <Route path="/abs" element={<Abs />} />
        <Route path="/recovery" element={<Recovery />} />
        <Route path="/buy" element={<Buy />} />
        <Route path="/goals" element={<Goals />} />
        <Route path="/year" element={<Year />} />
        <Route path="/vest" element={<Vest />} />
        <Route path="/exercises" element={<Exercises />} />
        <Route path="/exercises/:id" element={<Exercises />} />
        <Route path="/form" element={<FormCheck />} />
        <Route path="/form/:id" element={<FormCheck />} />
        <Route path="/code" element={<Code />} />
        <Route path="/trim" element={<Trim />} />
        {DemoCheck && <Route path="/dev/demos" element={<DemoCheck />} />}
        <Route path="/progress" element={<Progress />} />
        <Route path="/history" element={<History />} />
        <Route path="/sleep" element={<Sleep />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/safety" element={<Safety />} />
        <Route path="/maxes" element={<Maxes />} />
        <Route path="/badges" element={<Badges />} />
        <Route path="/story" element={<Story />} />
        <Route path="/body" element={<Body />} />
        <Route path="/scale" element={<Scale />} />
        <Route path="/holidays" element={<Holidays />} />
        <Route path="/home-screen" element={<HomeScreen />} />
        <Route path="/look" element={<LookPage />} />
        <Route path="/help" element={<Help />} />
        <Route path="/more" element={<More />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      {showTabs && <TabBar />}
      <Toast />
      <Suspense fallback={null}><ReminderSync /><LinkSync /><TrackerSync /><GlanceSync /><MenuKeeper /><AddOnAsk /><Tour /><Celebrate /></Suspense>
    </>
  )
}

export default function App() {
  // the test version runs inside another page, which does not pass addresses on
  if (TEST) return <ErrorBoundary><MemoryRouter initialEntries={[location.hash.slice(1) || '/']}><Suspense fallback={null}><TestPeople /></Suspense><Shell /></MemoryRouter></ErrorBoundary>
  return <ErrorBoundary><HashRouter><Shell /></HashRouter></ErrorBoundary>
}
