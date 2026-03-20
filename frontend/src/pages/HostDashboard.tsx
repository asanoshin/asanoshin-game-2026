import { useEffect, useState } from 'react'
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

export default function HostDashboard() {
  const [tab, setTab] = useState<'scores' | 'quiz'>('scores')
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
          {(['scores', 'quiz'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="px-4 py-2 rounded-lg font-medium text-sm transition-colors"
              style={{
                backgroundColor: tab === t ? '#3D3229' : '#FFFFFF',
                color: tab === t ? '#F7F3EE' : '#3D3229',
                border: '1px solid #E8E0D4',
              }}
            >
              {t === 'scores' ? '活動積分' : '團隊答題'}
            </button>
          ))}
        </div>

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
