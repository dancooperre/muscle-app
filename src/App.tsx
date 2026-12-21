import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import TabBar from './components/TabBar'
import Home from './pages/Home'
import Quiz from './pages/Quiz'
import Plan from './pages/Plan'
import More from './pages/More'
import Soon from './pages/Soon'
import Checkin from './pages/Checkin'

function Shell() {
  const { pathname } = useLocation()
  const showTabs = pathname !== '/' && pathname !== '/quiz'
  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/quiz" element={<Quiz />} />
        <Route path="/plan" element={<Plan />} />
        <Route path="/checkin" element={<Checkin />} />
        <Route path="/workout" element={<Soon title="Workout" step={2} text="Log sets, rest timer and automatic weight progression." />} />
        <Route path="/eat" element={<Soon title="Eat" step={3} text="Shake builder, meal checklist and shopping list." />} />
        <Route path="/progress" element={<Soon title="Progress" step={4} text="Weight trend, personal records and weekly check." />} />
        <Route path="/more" element={<More />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {showTabs && <TabBar />}
    </>
  )
}

export default function App() {
  return <HashRouter><Shell /></HashRouter>
}
