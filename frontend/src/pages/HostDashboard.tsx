import { useEffect, useState, useRef, useCallback } from 'react'
import { api } from '../lib/api'
import { useGameState } from '../hooks/useGameState'
import { useAnswers, type Answer } from '../hooks/useAnswers'

interface QuizMember {
  id: number
  team_id: number
  name: string
  role: string
  created_at: string
}

interface Team {
  id: number
  name: string
  created_at: string
  quiz_members: QuizMember[]
}

interface Question {
  id: number
  question_number: number
  category: string
  question_text: string
  correct_answer: string | null
  created_at: string
}

interface ScoreRow {
  team_id: number
  game_name: string
  score: number
}

const GAMES = [
  { label: '小天使小主人', key: 'secret_santa' },
  { label: '畫圖接龍', key: 'drawing_relay' },
  { label: '團隊答題', key: 'quiz' },
  { label: '我的老天鵝', key: 'oh_my_goose' },
  { label: '猜猜我是誰', key: 'guess_who' },
]

const TEAM_COLORS: Record<number, { name: string; color: string }> = {
  1: { name: 'coral', color: '#D4725C' },
  2: { name: 'ocean', color: '#5B8FA8' },
  3: { name: 'forest', color: '#6B8E5A' },
  4: { name: 'gold', color: '#C4A24E' },
}

const GAME_STATUSES = [
  { key: 'waiting', label: '等待中' },
  { key: 'secret_santa', label: '小天使小主人' },
  { key: 'drawing_relay', label: '畫圖接龍' },
  { key: 'quiz_active', label: '答題進行中' },
  { key: 'quiz_revealing', label: '公佈答案' },
  { key: 'oh_my_goose', label: '我的老天鵝' },
  { key: 'guess_who', label: '猜猜我是誰' },
  { key: 'awards', label: '頒獎' },
]

const SCHEDULE = [
  { name: '小天使小主人', start: '18:40', end: '19:00', status: 'secret_santa' },
  { name: '抽獎 1', start: '19:00', end: '19:10', status: null },
  { name: '畫圖接龍', start: '19:10', end: '19:30', status: 'drawing_relay' },
  { name: '抽獎 2', start: '19:30', end: '19:40', status: null },
  { name: '團隊答題', start: '19:40', end: '19:55', status: 'quiz_active' },
  { name: '我的老天鵝', start: '19:55', end: '20:15', status: 'oh_my_goose' },
  { name: '抽獎 3', start: '20:15', end: '20:25', status: null },
  { name: '猜猜我是誰', start: '20:25', end: '20:45', status: 'guess_who' },
  { name: '頒獎', start: '20:45', end: '20:55', status: 'awards' },
  { name: '抽獎 4', start: '20:55', end: '21:05', status: null },
]

function parseTime(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

function useNow() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 10000)
    return () => clearInterval(id)
  }, [])
  return now
}

export default function HostDashboard() {
  const [tab, setTab] = useState<'schedule' | 'scores' | 'drawing' | 'quiz'>('schedule')
  const [teams, setTeams] = useState<Team[]>([])
  const [questions, setQuestions] = useState<Question[]>([])
  const [scores, setScores] = useState<Record<number, Record<string, number>>>({})
  const [saving, setSaving] = useState(false)

  const gameState = useGameState()
  const allAnswers = useAnswers()

  useEffect(() => {
    api.get<Team[]>('/api/teams').then(setTeams).catch(console.error)
    api.get<Question[]>('/api/questions/all').then(setQuestions).catch(console.error)
    api.get<ScoreRow[]>('/api/event-scores').then((data) => {
      const map: Record<number, Record<string, number>> = {}
      for (const row of data) {
        if (!map[row.team_id]) map[row.team_id] = {}
        map[row.team_id][row.game_name] = row.score
      }
      setScores(map)
    }).catch(console.error)
  }, [])

  const currentQuestionNum = gameState?.current_question ?? 0
  const currentQuestion = questions.find((q) => q.question_number === currentQuestionNum)
  const currentQuestionId = currentQuestion?.id

  const getTeamAnswer = (teamId: number, questionId: number | undefined): Answer | undefined =>
    questionId !== undefined ? allAnswers.find((a) => a.team_id === teamId && a.question_id === questionId) : undefined

  const handleScoreChange = (teamId: number, gameKey: string, value: string) => {
    const num = parseInt(value) || 0
    setScores((prev) => ({
      ...prev,
      [teamId]: { ...(prev[teamId] || {}), [gameKey]: num },
    }))
  }

  const getTotal = (teamId: number) =>
    GAMES.reduce((sum, g) => sum + (scores[teamId]?.[g.key] || 0), 0)

  const handleSaveScores = async () => {
    setSaving(true)
    try {
      const payload: ScoreRow[] = []
      for (const team of teams) {
        for (const game of GAMES) {
          if (game.key === 'quiz') continue
          payload.push({
            team_id: team.id,
            game_name: game.key,
            score: scores[team.id]?.[game.key] || 0,
          })
        }
      }
      await api.patch('/api/event-scores', { scores: payload })
      alert('分數已儲存')
    } catch (e) {
      alert('儲存失敗')
    } finally {
      setSaving(false)
    }
  }

  const handlePrevQuestion = async () => {
    const newNum = Math.max(1, currentQuestionNum - 1)
    await api.patch('/api/game/state', { current_question: newNum, status: 'quiz_active' })
  }

  const handleNextQuestion = async () => {
    const maxNum = questions.length > 0 ? Math.max(...questions.map((q) => q.question_number)) : 1
    const newNum = Math.min(maxNum, currentQuestionNum + 1)
    await api.patch('/api/game/state', { current_question: newNum, status: 'quiz_active' })
  }

  const handleReveal = async () => {
    await api.patch('/api/game/state', { current_question: currentQuestionNum, status: 'quiz_revealing' })
  }

  const handleMarkAnswer = async (teamId: number, isCorrect: boolean) => {
    const ans = getTeamAnswer(teamId, currentQuestionId)
    if (!ans) return
    await api.patch(`/api/answers/${ans.id}/judge`, { is_correct: isCorrect })
  }

  const handleSetStatus = async (status: string) => {
    await api.patch('/api/game/state', { status })
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#F7F3EE' }}>
      <div className="max-w-6xl mx-auto px-4 py-6">
        <h1 className="text-2xl font-bold mb-6" style={{ color: '#3D3229' }}>主持人控制台</h1>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          {([['schedule', '流程表'], ['scores', '活動積分'], ['drawing', '畫圖接龍'], ['quiz', '團隊答題']] as const).map(([t, label]) => (
            <button
              key={t}
              onClick={() => setTab(t as 'schedule' | 'scores' | 'drawing' | 'quiz')}
              className="px-4 py-2 rounded-lg font-medium text-sm transition-colors"
              style={{
                backgroundColor: tab === t ? '#3D3229' : '#FFFFFF',
                color: tab === t ? '#F7F3EE' : '#3D3229',
                border: '1px solid #E8E0D4',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Tab 0: Schedule */}
        {tab === 'schedule' && <SchedulePanel gameState={gameState} onSetStatus={handleSetStatus} />}

        {/* Tab: Drawing Relay */}
        {tab === 'drawing' && <DrawingRelayPanel />}

        {/* Tab 1: Event Scores */}
        {tab === 'scores' && (
          <div className="flex flex-col gap-4">
            {/* Score Table */}
            <div
              className="rounded-xl p-4 overflow-x-auto"
              style={{ backgroundColor: '#FFFFFF', border: '1px solid #E8E0D4' }}
            >
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className="text-left py-2 pr-4" style={{ color: '#A0917B' }}>遊戲</th>
                    {teams.map((team) => (
                      <th key={team.id} className="text-center py-2 px-2" style={{ color: TEAM_COLORS[team.id]?.color || '#3D3229' }}>
                        {team.name}
                        <div className="text-xs font-normal" style={{ color: '#A0917B' }}>
                          ({team.quiz_members?.[0]?.name || ''})
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {GAMES.map((game) => (
                    <tr key={game.key} style={{ borderTop: '1px solid #F0EDE8' }}>
                      <td className="py-2 pr-4 font-medium" style={{ color: '#3D3229' }}>{game.label}</td>
                      {teams.map((team) => (
                        <td key={team.id} className="py-2 px-2 text-center">
                          {game.key === 'quiz' ? (
                            <span className="font-semibold" style={{ color: '#6B8E5A' }}>
                              {scores[team.id]?.[game.key] || 0}
                            </span>
                          ) : (
                            <input
                              type="number"
                              min="0"
                              value={scores[team.id]?.[game.key] || 0}
                              onChange={(e) => handleScoreChange(team.id, game.key, e.target.value)}
                              className="w-16 text-center rounded px-1 py-1 outline-none"
                              style={{ backgroundColor: '#F7F3EE', border: '1px solid #E8E0D4', color: '#3D3229' }}
                            />
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {/* Total row */}
                  <tr style={{ borderTop: '2px solid #E8E0D4' }}>
                    <td className="py-2 pr-4 font-bold" style={{ color: '#3D3229' }}>總計</td>
                    {teams.map((team) => (
                      <td key={team.id} className="py-2 px-2 text-center font-bold" style={{ color: '#3D3229' }}>
                        {getTotal(team.id)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
              <div className="mt-4 flex justify-end">
                <button
                  onClick={handleSaveScores}
                  disabled={saving}
                  className="px-4 py-2 rounded-lg font-semibold text-sm transition-opacity disabled:opacity-50"
                  style={{ backgroundColor: '#3D3229', color: '#F7F3EE' }}
                >
                  {saving ? '儲存中...' : '儲存分數'}
                </button>
              </div>
            </div>

            {/* Game Status Control */}
            <div
              className="rounded-xl p-4"
              style={{ backgroundColor: '#FFFFFF', border: '1px solid #E8E0D4' }}
            >
              <div className="text-xs font-semibold mb-3" style={{ color: '#A0917B' }}>
                計分板畫面控制（目前：{gameState?.status || '-'}）
              </div>
              <div className="flex flex-wrap gap-2">
                {GAME_STATUSES.map((s) => (
                  <button
                    key={s.key}
                    onClick={() => handleSetStatus(s.key)}
                    className="px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                    style={{
                      backgroundColor: gameState?.status === s.key ? '#3D3229' : '#F7F3EE',
                      color: gameState?.status === s.key ? '#F7F3EE' : '#3D3229',
                      border: '1px solid #E8E0D4',
                    }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Quiz Control */}
        {tab === 'quiz' && (
          <div className="grid grid-cols-3 gap-4">
            {/* Left: Question list */}
            <div
              className="rounded-xl p-3 overflow-y-auto"
              style={{ backgroundColor: '#FFFFFF', border: '1px solid #E8E0D4', maxHeight: '70vh' }}
            >
              <div className="text-xs font-semibold mb-2" style={{ color: '#A0917B' }}>題目列表</div>
              {questions.map((q) => (
                <button
                  key={q.id}
                  onClick={() => api.patch('/api/game/state', { current_question: q.question_number, status: 'quiz_active' })}
                  className="w-full text-left px-2 py-2 rounded-lg mb-1 text-sm transition-colors"
                  style={{
                    backgroundColor: q.question_number === currentQuestionNum ? '#3D3229' : 'transparent',
                    color: q.question_number === currentQuestionNum ? '#F7F3EE' : '#3D3229',
                  }}
                >
                  <span className="font-mono text-xs mr-2" style={{ color: q.question_number === currentQuestionNum ? '#A0917B' : '#A0917B' }}>
                    {String(q.question_number).padStart(2, '0')}
                  </span>
                  {q.question_text.slice(0, 20)}{q.question_text.length > 20 ? '...' : ''}
                </button>
              ))}
            </div>

            {/* Middle: Current question + controls */}
            <div
              className="rounded-xl p-4"
              style={{ backgroundColor: '#FFFFFF', border: '1px solid #E8E0D4' }}
            >
              <div className="text-xs font-semibold mb-2" style={{ color: '#A0917B' }}>
                當前題目 #{currentQuestionNum}
              </div>
              <p className="font-medium mb-3 leading-relaxed" style={{ color: '#3D3229' }}>
                {currentQuestion?.question_text || '等待題目...'}
              </p>
              <div
                className="text-sm px-3 py-2 rounded-lg mb-4"
                style={{ backgroundColor: '#F0EDE8', color: '#6B8E5A' }}
              >
                答案：{currentQuestion?.correct_answer || '-'}
              </div>

              <div className="text-xs mb-1" style={{ color: '#A0917B' }}>
                狀態：<span className="font-semibold" style={{ color: '#3D3229' }}>{gameState?.status || '-'}</span>
              </div>

              {/* Controls */}
              <div className="flex gap-2 mt-4">
                <button
                  onClick={handlePrevQuestion}
                  className="flex-1 py-2 rounded-lg text-sm font-semibold transition-opacity hover:opacity-80"
                  style={{ backgroundColor: '#F0EDE8', color: '#3D3229' }}
                >
                  上一題
                </button>
                <button
                  onClick={handleReveal}
                  className="flex-1 py-2 rounded-lg text-sm font-semibold transition-opacity hover:opacity-80"
                  style={{ backgroundColor: '#C4A24E', color: '#FFFFFF' }}
                >
                  公佈答案
                </button>
                <button
                  onClick={handleNextQuestion}
                  className="flex-1 py-2 rounded-lg text-sm font-semibold transition-opacity hover:opacity-80"
                  style={{ backgroundColor: '#3D3229', color: '#F7F3EE' }}
                >
                  下一題
                </button>
              </div>
            </div>

            {/* Right: Team answers */}
            <div
              className="rounded-xl p-4"
              style={{ backgroundColor: '#FFFFFF', border: '1px solid #E8E0D4' }}
            >
              <div className="text-xs font-semibold mb-3" style={{ color: '#A0917B' }}>各組回答</div>
              <div className="flex flex-col gap-3">
                {teams.map((team) => {
                  const ans = getTeamAnswer(team.id, currentQuestionId)
                  const teamColor = TEAM_COLORS[team.id]?.color || '#3D3229'
                  return (
                    <div
                      key={team.id}
                      className="p-3 rounded-lg"
                      style={{ backgroundColor: '#F7F3EE', border: `1px solid ${teamColor}33` }}
                    >
                      <div className="font-semibold text-sm mb-1" style={{ color: teamColor }}>
                        {team.name}
                      </div>
                      <div className="text-sm mb-2" style={{ color: '#3D3229' }}>
                        {ans?.answer_text || <span style={{ color: '#A0917B' }}>尚未作答</span>}
                      </div>
                      {ans && (
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleMarkAnswer(team.id, true)}
                            className="flex-1 py-1 rounded text-xs font-semibold transition-opacity hover:opacity-80"
                            style={{
                              backgroundColor: ans.is_correct === true ? '#6B8E5A' : '#E8E0D4',
                              color: ans.is_correct === true ? '#FFFFFF' : '#3D3229',
                            }}
                          >
                            答對 ✓
                          </button>
                          <button
                            onClick={() => handleMarkAnswer(team.id, false)}
                            className="flex-1 py-1 rounded text-xs font-semibold transition-opacity hover:opacity-80"
                            style={{
                              backgroundColor: ans.is_correct === false ? '#D4725C' : '#E8E0D4',
                              color: ans.is_correct === false ? '#FFFFFF' : '#3D3229',
                            }}
                          >
                            答錯 ✕
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function SchedulePanel({ gameState, onSetStatus }: { gameState: { current_question: number; status: string } | null; onSetStatus: (s: string) => void }) {
  const now = useNow()
  const nowMin = now.getHours() * 60 + now.getMinutes()

  return (
    <div className="rounded-xl p-4" style={{ backgroundColor: '#FFFFFF', border: '1px solid #E8E0D4' }}>
      <div className="text-xs font-semibold mb-3" style={{ color: '#A0917B' }}>
        活動流程（{now.getHours().toString().padStart(2, '0')}:{now.getMinutes().toString().padStart(2, '0')} 更新）
      </div>
      <div className="flex flex-col gap-1">
        {SCHEDULE.map((item, idx) => {
          const startMin = parseTime(item.start)
          const endMin = parseTime(item.end)
          const isCurrent = nowMin >= startMin && nowMin < endMin
          const isPast = nowMin >= endMin
          const isWarning = isCurrent && (endMin - nowMin) <= 2
          const isActive = gameState?.status === item.status

          return (
            <div
              key={idx}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all"
              style={{
                backgroundColor: isCurrent ? (isWarning ? '#FEF2F2' : '#F7F3EE') : 'transparent',
                border: isCurrent ? `2px solid ${isWarning ? '#D4725C' : '#C4A24E'}` : '2px solid transparent',
                opacity: isPast ? 0.4 : 1,
                animation: isWarning ? 'pulse 1.5s infinite' : undefined,
              }}
            >
              <div className="w-16 text-sm font-mono flex-shrink-0" style={{ color: isCurrent ? '#3D3229' : '#A0917B' }}>
                {item.start}
              </div>
              <div className="flex-1 font-medium text-sm" style={{ color: isCurrent ? '#3D3229' : isPast ? '#A0917B' : '#3D3229' }}>
                {item.name}
                {isCurrent && <span className="ml-2 text-xs" style={{ color: isWarning ? '#D4725C' : '#C4A24E' }}>● 進行中</span>}
                {isWarning && <span className="ml-1 text-xs font-bold" style={{ color: '#D4725C' }}>⚠ 即將結束</span>}
              </div>
              <div className="text-xs flex-shrink-0" style={{ color: '#A0917B' }}>
                {endMin - startMin} 分鐘
              </div>
              {item.status && (
                <button
                  onClick={() => onSetStatus(item.status!)}
                  className="px-2 py-1 rounded text-xs font-medium flex-shrink-0 transition-opacity hover:opacity-80"
                  style={{
                    backgroundColor: isActive ? '#3D3229' : '#F2EDE6',
                    color: isActive ? '#F7F3EE' : '#A0917B',
                  }}
                >
                  {isActive ? '✓ 已切換' : '切換投影'}
                </button>
              )}
            </div>
          )
        })}
      </div>
      <style>{`@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.7; } }`}</style>
    </div>
  )
}

const DRAWING_ROUNDS = [
  { label: 'A 輪', topics: ['豆花', '義大利麵'], time: 40 },
  { label: 'B 輪', topics: ['保全設定', '清點疫苗'], time: 40 },
  { label: 'A 輪', topics: ['雞飛狗跳', '胸有成竹'], time: 60 },
]

function DrawingRelayPanel() {
  const [activeRound, setActiveRound] = useState(0)
  const [showTopics, setShowTopics] = useState(false)
  const [timer, setTimer] = useState(0)
  const [running, setRunning] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const stopTimer = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    intervalRef.current = null
    setRunning(false)
  }, [])

  const startTimer = useCallback(() => {
    stopTimer()
    const seconds = DRAWING_ROUNDS[activeRound].time
    setTimer(seconds)
    setRunning(true)
    intervalRef.current = setInterval(() => {
      setTimer((prev) => {
        if (prev <= 1) { stopTimer(); return 0 }
        return prev - 1
      })
    }, 1000)
  }, [activeRound, stopTimer])

  useEffect(() => () => { if (intervalRef.current) clearInterval(intervalRef.current) }, [])

  const round = DRAWING_ROUNDS[activeRound]
  const timerColor = timer <= 5 && running ? '#D4725C' : timer <= 10 && running ? '#C4A24E' : '#3D3229'

  return (
    <div className="flex flex-col gap-4">
      {/* 注意事項 */}
      <div className="rounded-xl p-4" style={{ backgroundColor: '#FFFFFF', border: '1px solid #E8E0D4' }}>
        <div className="text-xs font-semibold mb-3" style={{ color: '#A0917B' }}>注意事項</div>
        <div className="flex flex-col gap-2 text-sm" style={{ color: '#3D3229' }}>
          <div>📌 每組派 <b>4 人</b>，一次 <b>兩組</b>對抗</div>
          <div>📌 第 1 人看題目畫圖 → 第 2 人猜 → 第 3 人根據答案畫 → 第 4 人猜最終答案</div>
          <div>📌 畫圖時<b>不能寫字</b>，不能說話，不能比手勢</div>
          <div>📌 前兩輪每次 <b>40 秒</b>，最後一輪 <b>60 秒</b></div>
          <div>📌 每猜對一題得 <b>2 分</b></div>
        </div>
      </div>

      {/* 輪次選擇 */}
      <div className="rounded-xl p-4" style={{ backgroundColor: '#FFFFFF', border: '1px solid #E8E0D4' }}>
        <div className="text-xs font-semibold mb-3" style={{ color: '#A0917B' }}>輪次</div>
        <div className="flex gap-2 mb-4">
          {DRAWING_ROUNDS.map((r, i) => (
            <button key={i} onClick={() => { setActiveRound(i); setShowTopics(false); stopTimer() }}
              className="flex-1 py-2 rounded-lg text-sm font-semibold transition-colors"
              style={{
                backgroundColor: activeRound === i ? '#3D3229' : '#F7F3EE',
                color: activeRound === i ? '#F7F3EE' : '#3D3229',
                border: '1px solid #E8E0D4',
              }}>
              第 {i + 1} 輪（{r.label}）
              <div className="text-xs font-normal mt-0.5" style={{ color: activeRound === i ? '#A0917B' : '#A0917B' }}>
                {r.time} 秒
              </div>
            </button>
          ))}
        </div>

        {/* 題目區 */}
        <div className="rounded-xl p-6 text-center" style={{ backgroundColor: '#F7F3EE', border: '1px solid #E8E0D4' }}>
          {!showTopics ? (
            <div>
              <div className="text-lg font-semibold mb-3" style={{ color: '#3D3229' }}>
                第 {activeRound + 1} 輪（{round.label}）— {round.time} 秒
              </div>
              <button onClick={() => setShowTopics(true)}
                className="px-6 py-3 rounded-xl font-bold text-base transition-opacity hover:opacity-80"
                style={{ backgroundColor: '#C4A24E', color: '#FFFFFF' }}>
                顯示題目
              </button>
            </div>
          ) : (
            <div>
              <div className="flex justify-center gap-8 mb-6">
                {round.topics.map((topic, i) => (
                  <div key={i} className="rounded-xl px-8 py-4" style={{ backgroundColor: '#FFFFFF', border: '2px solid #E8E0D4' }}>
                    <div className="text-xs mb-1" style={{ color: '#A0917B' }}>題目 {i + 1}</div>
                    <div className="text-3xl font-bold" style={{ color: '#3D3229' }}>{topic}</div>
                  </div>
                ))}
              </div>

              {/* 計時器 */}
              <div className="text-6xl font-bold mb-4" style={{
                color: timerColor,
                animation: timer <= 5 && running ? 'pulse 0.5s infinite' : undefined,
              }}>
                {running ? timer : round.time}
              </div>
              <div className="flex justify-center gap-3">
                {!running ? (
                  <button onClick={startTimer}
                    className="px-6 py-2 rounded-lg font-semibold text-sm"
                    style={{ backgroundColor: '#3D3229', color: '#F7F3EE' }}>
                    ▶ 開始計時
                  </button>
                ) : (
                  <button onClick={stopTimer}
                    className="px-6 py-2 rounded-lg font-semibold text-sm"
                    style={{ backgroundColor: '#D4725C', color: '#FFFFFF' }}>
                    ■ 停止
                  </button>
                )}
                <button onClick={() => { stopTimer(); setShowTopics(false) }}
                  className="px-4 py-2 rounded-lg text-sm"
                  style={{ backgroundColor: '#F2EDE6', color: '#3D3229' }}>
                  隱藏題目
                </button>
              </div>
              {timer === 0 && running === false && showTopics && (
                <div className="mt-3 text-lg font-bold" style={{ color: '#D4725C' }}>⏰ 時間到！</div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
