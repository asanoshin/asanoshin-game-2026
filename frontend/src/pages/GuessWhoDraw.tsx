import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '../lib/supabase'
import { api } from '../lib/api'

interface Team {
  id: number
  name: string
  quiz_members: { name: string; role: string }[]
}

interface DrawResult {
  team_id: number
  scenario: string
  person: string
}

const SCENARIOS = [
  { key: 'wrong_message', label: '傳錯訊息到不該傳的人', image: '/guess-who/wrong_message.png' },
  { key: 'missed_flight', label: '趕飛機衝到登機門，飛機飛走了', image: '/guess-who/missed_flight.png' },
  { key: 'cold_shower', label: '洗澡洗到一半發現沒熱水', image: '/guess-who/cold_shower.png' },
  { key: 'ghost_curtain', label: '以為有鬼，其實是窗簾在飄', image: '/guess-who/ghost_curtain.png' },
]

// 實際會被抽到的人選
const DRAW_CANDIDATES = [
  { name: '周庭妤', teamId: 1 },
  { name: '黃靖淳', teamId: 1 },
  { name: '黃育庭', teamId: 2 },
  { name: '潘研', teamId: 3 },
  { name: '王宜薇', teamId: 2 },
]

const TEAM_COLORS: Record<number, string> = {
  1: '#D4725C', 2: '#5B8FA8', 3: '#6B8E5A', 4: '#C4A24E',
}

type Phase = 'select' | 'ready' | 'rolling' | 'result' | 'already'

export default function GuessWhoDraw() {
  const [teams, setTeams] = useState<Team[]>([])
  const [draws, setDraws] = useState<DrawResult[]>([])
  const [selectedTeam, setSelectedTeam] = useState<number | null>(null)
  const [phase, setPhase] = useState<Phase>('select')
  const [result, setResult] = useState<{ scenario: typeof SCENARIOS[0]; person: string } | null>(null)
  const [rollingText, setRollingText] = useState({ scenario: '', person: '' })

  useEffect(() => {
    api.get<Team[]>('/api/teams').then(setTeams).catch(console.error)
    loadDraws()
  }, [])

  const loadDraws = async () => {
    const { data } = await supabase.from('quiz_guess_who_draws').select('*')
    if (data) setDraws(data)
  }

  const getAvailableScenarios = () => {
    const usedScenarios = draws.map((d) => d.scenario)
    return SCENARIOS.filter((s) => !usedScenarios.includes(s.key))
  }

  const getAvailablePeople = (teamId: number) => {
    const usedPeople = draws.map((d) => d.person)
    return DRAW_CANDIDATES.filter((p) => p.teamId !== teamId && !usedPeople.includes(p.name))
  }

  // 滾動動畫用：所有成員（排除自己那組）
  const getRollingPeople = (teamId: number) => {
    return teams.flatMap((t) =>
      t.id !== teamId ? t.quiz_members.map((m) => m.name) : []
    )
  }

  const hasDrawn = (teamId: number) => draws.some((d) => d.team_id === teamId)

  const handleSelectTeam = (teamId: number) => {
    if (hasDrawn(teamId)) return
    setSelectedTeam(teamId)
    setPhase('ready')
  }

  const handleDraw = async () => {
    if (!selectedTeam) return

    const availScenarios = getAvailableScenarios()
    const availPeople = getAvailablePeople(selectedTeam)

    if (availScenarios.length === 0 || availPeople.length === 0) return

    // Start rolling animation
    setPhase('rolling')
    const rollingNames = getRollingPeople(selectedTeam)

    const rollDuration = 2500
    const rollInterval = 80
    let elapsed = 0
    const timer = setInterval(() => {
      elapsed += rollInterval
      setRollingText({
        scenario: availScenarios[Math.floor(Math.random() * availScenarios.length)].label,
        person: rollingNames[Math.floor(Math.random() * rollingNames.length)] || '...',
      })
      if (elapsed >= rollDuration) {
        clearInterval(timer)

        // Pick final result
        const pickedScenario = availScenarios[Math.floor(Math.random() * availScenarios.length)]
        const pickedPerson = availPeople[Math.floor(Math.random() * availPeople.length)]

        // Save to Supabase
        supabase.from('quiz_guess_who_draws').insert({
          team_id: selectedTeam,
          scenario: pickedScenario.key,
          person: pickedPerson.name,
        }).then(() => loadDraws())

        setResult({ scenario: pickedScenario, person: pickedPerson.name })
        setPhase('result')
      }
    }, rollInterval)
  }

  const handleBack = () => {
    setSelectedTeam(null)
    setResult(null)
    setPhase('select')
  }

  const teamName = teams.find((t) => t.id === selectedTeam)?.name || ''
  const teamColor = selectedTeam ? TEAM_COLORS[selectedTeam] || '#3D3229' : '#3D3229'

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-8"
      style={{ backgroundColor: '#F7F3EE', fontFamily: "'Noto Sans TC', sans-serif" }}>

      <AnimatePresence mode="wait">
        {phase === 'select' && (
          <motion.div key="select" className="text-center w-full max-w-md"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <h1 className="text-3xl font-bold mb-2" style={{ color: '#3D3229' }}>🎭 猜猜我是誰</h1>
            <p className="text-sm mb-4" style={{ color: '#A0917B' }}>選擇你的組別來抽籤</p>
            <img src="/guess-who/qrcode.svg" alt="掃碼抽籤" className="mx-auto mb-6" style={{ width: '120px', height: '120px' }} />
            <div className="flex flex-col gap-3">
              {teams.map((team) => {
                const drawn = hasDrawn(team.id)
                const color = TEAM_COLORS[team.id] || '#3D3229'
                return (
                  <button key={team.id} onClick={() => handleSelectTeam(team.id)}
                    disabled={drawn}
                    className="py-4 rounded-xl font-semibold text-lg transition-opacity disabled:cursor-not-allowed"
                    style={{
                      backgroundColor: drawn ? '#F2EDE6' : '#FFFFFF',
                      color: drawn ? '#A0917B' : color,
                      border: `2px solid ${drawn ? '#E8E0D4' : color}`,
                      opacity: drawn ? 0.5 : 1,
                    }}>
                    {team.name} {drawn ? '（已抽）' : ''}
                  </button>
                )
              })}
            </div>
          </motion.div>
        )}

        {phase === 'ready' && (
          <motion.div key="ready" className="text-center w-full max-w-sm"
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
            <div className="text-6xl mb-6">🎲</div>
            <h2 className="text-2xl font-bold mb-2" style={{ color: teamColor }}>{teamName}</h2>
            <p className="text-base mb-8" style={{ color: '#A0917B' }}>準備好了嗎？按下按鈕抽籤！</p>
            <button onClick={handleDraw}
              className="w-full py-4 rounded-xl font-bold text-xl transition-opacity hover:opacity-80"
              style={{ backgroundColor: '#3D3229', color: '#F7F3EE' }}>
              開始抽籤
            </button>
            <button onClick={handleBack} className="mt-4 text-sm" style={{ color: '#A0917B' }}>← 返回</button>
          </motion.div>
        )}

        {phase === 'rolling' && (
          <motion.div key="rolling" className="text-center w-full max-w-sm"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="text-4xl mb-6" style={{ animation: 'spin 0.5s linear infinite' }}>🎰</div>
            <div className="rounded-2xl p-8 mb-4"
              style={{ backgroundColor: '#FFFFFF', border: '2px solid #E8E0D4' }}>
              <div className="text-sm mb-2" style={{ color: '#A0917B' }}>情境</div>
              <div className="text-xl font-bold mb-4" style={{ color: '#3D3229', animation: 'pulse 0.3s infinite' }}>
                {rollingText.scenario || '...'}
              </div>
              <div className="text-sm mb-2" style={{ color: '#A0917B' }}>角色</div>
              <div className="text-xl font-bold" style={{ color: teamColor, animation: 'pulse 0.3s infinite' }}>
                {rollingText.person || '...'}
              </div>
            </div>
            <p className="text-sm" style={{ color: '#A0917B' }}>抽籤中...</p>
            <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
            <style>{`@keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:0.4; } }`}</style>
          </motion.div>
        )}

        {(phase === 'result' || phase === 'already') && result && (
          <motion.div key="result" className="text-center w-full max-w-md"
            initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 200, damping: 20 }}>
            <h2 className="text-xl font-bold mb-4" style={{ color: teamColor }}>{teamName} 的任務</h2>
            <div className="rounded-2xl overflow-hidden mb-4"
              style={{ backgroundColor: '#FFFFFF', border: '2px solid #E8E0D4' }}>
              <img src={result.scenario.image} alt={result.scenario.label}
                className="w-full h-48 object-cover" />
              <div className="p-6">
                <div className="text-sm mb-1" style={{ color: '#A0917B' }}>請演出</div>
                <motion.div className="text-2xl font-bold mb-4" style={{ color: '#3D3229' }}
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}>
                  「{result.scenario.label}」
                </motion.div>
                <div className="text-sm mb-1" style={{ color: '#A0917B' }}>扮演的角色是</div>
                <motion.div className="text-3xl font-bold" style={{ color: teamColor }}
                  initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.6, type: 'spring' }}>
                  {result.person}
                </motion.div>
              </div>
            </div>
            <p className="text-xs mb-4" style={{ color: '#D4725C' }}>⚠ 只有你看得到！不要讓其他組看到</p>
            <button onClick={handleBack} className="text-sm px-4 py-2 rounded-lg"
              style={{ backgroundColor: '#F2EDE6', color: '#3D3229' }}>
              ← 返回選組
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
