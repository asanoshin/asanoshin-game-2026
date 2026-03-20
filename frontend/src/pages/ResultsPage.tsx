import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useScoreboard } from '../hooks/useScoreboard'

interface Team {
  id: number
  name: string
  created_at: string
  quiz_members: { id: number; team_id: number; name: string; role: string; created_at: string }[]
}

interface Question {
  id: number
  question_number: number
  category: string
  question_text: string
  correct_answer: string | null
  created_at: string
}

interface Answer {
  id: number
  team_id: number
  question_id: number
  answer_text: string
  is_correct: boolean | null
  submitted_at: string
  judged_at: string | null
}

const MEDAL = ['🥇', '🥈', '🥉']

const TEAM_COLORS: Record<number, { name: string; color: string }> = {
  1: { name: 'coral', color: '#D4725C' },
  2: { name: 'ocean', color: '#5B8FA8' },
  3: { name: 'forest', color: '#6B8E5A' },
  4: { name: 'gold', color: '#C4A24E' },
}

const GAMES = [
  { label: '小天使小主人', key: 'secret_santa' },
  { label: '畫圖接龍', key: 'drawing_relay' },
  { label: '我的老天鵝', key: 'oh_my_goose' },
  { label: '團隊答題', key: 'quiz' },
  { label: '猜猜我是誰', key: 'guess_who' },
]

export default function ResultsPage() {
  const [teams, setTeams] = useState<Team[]>([])
  const [questions, setQuestions] = useState<Question[]>([])
  const [answers, setAnswers] = useState<Answer[]>([])
  const scores = useScoreboard()

  useEffect(() => {
    api.get<Team[]>('/api/teams').then(setTeams).catch(console.error)
    api.get<Question[]>('/api/questions/all').then(setQuestions).catch(console.error)
    api.get<Answer[]>('/api/answers').then(setAnswers).catch(console.error)
  }, [])

  const getTotal = (teamId: number) =>
    GAMES.reduce((sum, g) => sum + (scores.find((s) => s.team_id === teamId && s.game_name === g.key)?.score || 0), 0)

  const rankedTeams = [...teams].sort((a, b) => getTotal(b.id) - getTotal(a.id))

  const getAnswer = (teamId: number, questionId: number) =>
    answers.find((a) => a.team_id === teamId && a.question_id === questionId)

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#F7F3EE' }}>
      <div className="max-w-7xl mx-auto px-6 py-8">
        <h1 className="text-4xl font-bold text-center mb-10" style={{ color: '#3D3229' }}>
          最終結果
        </h1>

        {/* Final ranking */}
        <div className="flex justify-center gap-6 mb-12">
          {rankedTeams.map((team, i) => {
            const teamColor = TEAM_COLORS[team.id]?.color || '#3D3229'
            return (
              <div
                key={team.id}
                className="flex flex-col items-center p-6 rounded-xl"
                style={{
                  backgroundColor: '#FFFFFF',
                  border: `2px solid ${teamColor}`,
                  minWidth: '140px',
                  transform: i === 0 ? 'scale(1.1)' : 'scale(1)',
                }}
              >
                <span className="text-4xl mb-2">{MEDAL[i] || `#${i + 1}`}</span>
                <div className="font-bold text-lg mb-1" style={{ color: teamColor }}>{team.name}</div>
                <div className="text-2xl font-bold" style={{ color: '#3D3229' }}>{getTotal(team.id)}</div>
                <div className="text-xs" style={{ color: '#A0917B' }}>分</div>
              </div>
            )
          })}
        </div>

        {/* Answer table */}
        <div
          className="rounded-xl overflow-x-auto"
          style={{ backgroundColor: '#FFFFFF', border: '1px solid #E8E0D4' }}
        >
          <table className="w-full text-sm">
            <thead>
              <tr style={{ backgroundColor: '#F7F3EE' }}>
                <th className="text-left px-4 py-3" style={{ color: '#A0917B' }}>#</th>
                <th className="text-left px-4 py-3" style={{ color: '#A0917B' }}>題目</th>
                <th className="text-left px-4 py-3" style={{ color: '#6B8E5A' }}>正確答案</th>
                {teams.map((team) => (
                  <th key={team.id} className="text-center px-4 py-3" style={{ color: TEAM_COLORS[team.id]?.color || '#3D3229' }}>
                    {team.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {questions.map((q) => (
                <tr key={q.id} style={{ borderTop: '1px solid #F0EDE8' }}>
                  <td className="px-4 py-3 font-mono text-xs" style={{ color: '#A0917B' }}>
                    {String(q.question_number).padStart(2, '0')}
                  </td>
                  <td className="px-4 py-3 max-w-xs" style={{ color: '#3D3229' }}>{q.question_text}</td>
                  <td className="px-4 py-3 font-semibold" style={{ color: '#6B8E5A' }}>{q.correct_answer}</td>
                  {teams.map((team) => {
                    const ans = getAnswer(team.id, q.id)
                    return (
                      <td key={team.id} className="px-4 py-3 text-center">
                        {ans ? (
                          <div className="flex flex-col items-center gap-1">
                            <span style={{ color: '#3D3229' }}>{ans.answer_text}</span>
                            <span style={{ color: ans.is_correct === true ? '#6B8E5A' : ans.is_correct === false ? '#D4725C' : '#A0917B' }}>
                              {ans.is_correct === true ? '✓' : ans.is_correct === false ? '✕' : '?'}
                            </span>
                          </div>
                        ) : (
                          <span style={{ color: '#E8E0D4' }}>—</span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
