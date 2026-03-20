import { BrowserRouter, Routes, Route } from 'react-router-dom'
import HomePage from './pages/HomePage'
import PlayerSelectTeam from './pages/PlayerSelectTeam'
import PlayerQuiz from './pages/PlayerQuiz'
import HostDashboard from './pages/HostDashboard'
import Scoreboard from './pages/Scoreboard'
import ResultsPage from './pages/ResultsPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/play" element={<PlayerSelectTeam />} />
        <Route path="/play/:teamId" element={<PlayerQuiz />} />
        <Route path="/host" element={<HostDashboard />} />
        <Route path="/scoreboard" element={<Scoreboard />} />
        <Route path="/results" element={<ResultsPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
