import { useEffect, useState, useCallback } from 'react'
import { api } from '../lib/api'
import { useAnswers } from '../hooks/useAnswers'
import { supabase } from '../lib/supabase'

const STORAGE_KEY = 'quiz_selected_team'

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
  created_at: string
}

const TEAM_COLORS: Record<number, { name: string; color: string }> = {
  1: { name: 'coral', color: '#D4725C' },
  2: { name: 'ocean', color: '#5B8FA8' },
  3: { name: 'forest', color: '#6B8E5A' },
  4: { name: 'gold', color: '#C4A24E' },
}

const STATUS_COLORS = {
  unanswered: '#E8E0D4',
  submitted: '#5B8FA8',
  correct: '#6B8E5A',
  wrong: '#D4725C',
}

export default function PlayerSelectTeam() {
  const [teams, setTeams] = useState<Team[]>([])
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? parseInt(saved) : null
  })
  const [claimedTeams, setClaimedTeams] = useState<Set<number>>(new Set())
  const [questions, setQuestions] = useState<Question[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [inputText, setInputText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const answers = useAnswers(selectedTeamId ?? undefined)

  const selectTeam = useCallback(async (teamId: number) => {
    // Claim the team in Supabase
    const { error: claimError } = await supabase.from('quiz_event_scores').upsert(
      { team_id: teamId, game_name: 'team_claimed', score: 1 },
      { onConflict: 'team_id,game_name' }
    )
    if (claimError) {
      console.error('Claim failed:', claimError)
      return
    }
    setSelectedTeamId(teamId)
    localStorage.setItem(STORAGE_KEY, String(teamId))
  }, [])

  // Load teams + check which teams are claimed
  useEffect(() => {
    api.get<Team[]>('/api/teams')
      .then((data) => {
        setTeams(data)
        setLoading(false)
      })
      .catch(() => {
        setError('無法載入隊伍資訊')
        setLoading(false)
      })

    // Check which teams are already claimed
    supabase.from('quiz_event_scores')
      .select('team_id')
      .eq('game_name', 'team_claimed')
      .then(({ data }) => {
        if (data) {
          setClaimedTeams(new Set(data.map((d: { team_id: number }) => d.team_id)))
        }
      })

    // Realtime: update claimed teams when others claim
    const channel = supabase
      .channel('team_claims')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_event_scores' },
        () => {
          supabase.from('quiz_event_scores')
            .select('team_id')
            .eq('game_name', 'team_claimed')
            .then(({ data }) => {
              if (data) {
                setClaimedTeams(new Set(data.map((d: { team_id: number }) => d.team_id)))
              }
            })
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [])

  // Load questions when team is selected
  useEffect(() => {
    if (selectedTeamId !== null) {
      api.get<Question[]>('/api/questions').then(setQuestions).catch(console.error)
    }
  }, [selectedTeamId])

  // When answers load, jump to first unanswered question
  useEffect(() => {
    if (questions.length === 0) return
    const sorted = [...questions].sort((a, b) => a.question_number - b.question_number)
    const firstUnanswered = sorted.findIndex(
      (q) => !answers.some((a) => a.question_id === q.id)
    )
    if (firstUnanswered !== -1) {
      setCurrentIndex(firstUnanswered)
    }
  }, [answers, questions])

  const sortedQuestions = [...questions].sort((a, b) => a.question_number - b.question_number)
  const currentQuestion = sortedQuestions[currentIndex]
  const currentAnswer = currentQuestion
    ? answers.find((a) => a.question_id === currentQuestion.id)
    : undefined
  const hasSubmitted = !!currentAnswer
  const isLastQuestion = currentIndex >= sortedQuestions.length - 1
  const allDone = sortedQuestions.length > 0 && sortedQuestions.every(
    (q) => answers.some((a) => a.question_id === q.id)
  )

  const selectedTeam = teams.find((t) => t.id === selectedTeamId)
  const teamColor = selectedTeamId ? TEAM_COLORS[selectedTeamId]?.color || '#3D3229' : '#3D3229'

  const getStatus = (questionId: number) => {
    const ans = answers.find((a) => a.question_id === questionId)
    if (!ans) return 'unanswered'
    if (ans.is_correct === true) return 'correct'
    if (ans.is_correct === false) return 'wrong'
    return 'submitted'
  }

  const handleSubmit = async () => {
    if (!inputText.trim() || hasSubmitted || !selectedTeamId || !currentQuestion) return
    setSubmitting(true)
    try {
      await api.post('/api/answers', {
        team_id: selectedTeamId,
        question_id: currentQuestion.id,
        answer_text: inputText.trim(),
      })
      setInputText('')
    } catch (e) {
      console.error(e)
    } finally {
      setSubmitting(false)
    }
  }

  const handleNext = () => {
    if (!isLastQuestion) {
      setCurrentIndex((prev) => prev + 1)
      setInputText('')
    }
  }

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1)
      setInputText('')
    }
  }

  // --- Team selection screen ---
  if (!selectedTeamId) {
    if (loading) {
      return (
        <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#F7F3EE' }}>
          <p style={{ color: '#A0917B' }}>載入中...</p>
        </div>
      )
    }

    if (error) {
      return (
        <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#F7F3EE' }}>
          <p style={{ color: '#D4725C' }}>{error}</p>
        </div>
      )
    }

    return (
      <div className="min-h-screen px-4 py-8" style={{ backgroundColor: '#F7F3EE' }}>
        <div className="max-w-lg mx-auto">
          <h1 className="text-2xl font-bold text-center mb-8" style={{ color: '#3D3229' }}>
            選擇你的隊伍
          </h1>

          <div className="grid grid-cols-2 gap-4">
            {teams.map((team) => {
              const color = TEAM_COLORS[team.id]?.color || '#3D3229'
              const myTeam = localStorage.getItem(STORAGE_KEY)
              const claimed = claimedTeams.has(team.id) && String(team.id) !== myTeam
              return (
                <button
                  key={team.id}
                  onClick={() => selectTeam(team.id)}
                  disabled={claimed}
                  className="p-4 rounded-xl text-left transition-transform disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: claimed ? '#F2EDE6' : '#FFFFFF',
                    border: `2px solid ${claimed ? '#E8E0D4' : color}`,
                    opacity: claimed ? 0.5 : 1,
                  }}
                >
                  <div
                    className="w-3 h-3 rounded-full mb-2"
                    style={{ backgroundColor: color }}
                  />
                  <h2 className="font-bold text-base mb-2" style={{ color: '#3D3229' }}>
                    {team.name}
                  </h2>
                  <div className="flex flex-col gap-1">
                    {team.quiz_members?.map((member) => (
                      <div key={member.id} className="flex items-center gap-1">
                        <span className="text-sm" style={{ color: '#3D3229' }}>{member.name}</span>
                        {member.role && (
                          <span
                            className="text-xs px-1 rounded"
                            style={{ backgroundColor: `${color}22`, color }}
                          >
                            {member.role}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  // --- Quiz screen ---
  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: '#F7F3EE' }}>
      <div className="max-w-sm w-full mx-auto flex flex-col flex-1 px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <span
            className="px-3 py-1 rounded-full text-sm font-semibold"
            style={{ backgroundColor: teamColor, color: '#FFFFFF' }}
          >
            {selectedTeam?.name}
          </span>
          <span className="text-sm" style={{ color: '#A0917B' }}>
            {currentIndex + 1} / {sortedQuestions.length}
          </span>
        </div>

        {/* All done */}
        {allDone && (
          <div
            className="rounded-xl p-6 mb-6 text-center"
            style={{ backgroundColor: '#FFFFFF', border: '1px solid #E8E0D4' }}
          >
            <div className="text-4xl mb-4">🎉</div>
            <p className="text-lg font-bold mb-2" style={{ color: '#3D3229' }}>全部答完了！</p>
            <p className="text-sm" style={{ color: '#A0917B' }}>
              答對 {answers.filter((a) => a.is_correct === true).length} / {sortedQuestions.length} 題
            </p>
          </div>
        )}

        {/* Question */}
        {currentQuestion && (
          <div
            className="flex-1 rounded-xl p-6 mb-6"
            style={{ backgroundColor: '#FFFFFF', border: '1px solid #E8E0D4' }}
          >
            <div className="text-xs font-semibold mb-3" style={{ color: '#A0917B' }}>
              第 {currentQuestion.question_number} 題
              {currentQuestion.category && (
                <span className="ml-2 px-2 py-0.5 rounded" style={{ backgroundColor: '#F0EDE8' }}>
                  {currentQuestion.category}
                </span>
              )}
            </div>
            <p className="text-lg font-medium leading-relaxed" style={{ color: '#3D3229' }}>
              {currentQuestion.question_text}
            </p>

            {/* Show submitted answer */}
            {hasSubmitted && (
              <div className="mt-4 pt-4" style={{ borderTop: '1px solid #E8E0D4' }}>
                <div className="flex items-center gap-2">
                  <span className="text-sm" style={{ color: '#A0917B' }}>
                    你的回答：{currentAnswer?.answer_text}
                  </span>
                  {currentAnswer?.is_correct !== null && (
                    <span className="text-lg">
                      {currentAnswer?.is_correct ? '✓' : '✕'}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Input area - only show if not submitted yet */}
        {currentQuestion && !hasSubmitted && (
          <div className="flex gap-2 mb-4">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={submitting}
              placeholder="輸入答案..."
              className="flex-1 px-4 py-3 rounded-xl outline-none text-sm"
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #E8E0D4',
                color: '#3D3229',
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
            />
            <button
              onClick={handleSubmit}
              disabled={submitting || !inputText.trim()}
              className="px-4 py-3 rounded-xl font-semibold text-sm transition-opacity disabled:opacity-40"
              style={{ backgroundColor: '#3D3229', color: '#F7F3EE' }}
            >
              提交
            </button>
          </div>
        )}

        {/* Navigation buttons */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={handlePrev}
            disabled={currentIndex === 0}
            className="flex-1 py-3 rounded-xl font-semibold text-sm transition-opacity disabled:opacity-30"
            style={{ backgroundColor: '#FFFFFF', color: '#3D3229', border: '1px solid #E8E0D4' }}
          >
            上一題
          </button>
          <button
            onClick={handleNext}
            disabled={isLastQuestion}
            className="flex-1 py-3 rounded-xl font-semibold text-sm transition-opacity disabled:opacity-30"
            style={{ backgroundColor: teamColor, color: '#FFFFFF' }}
          >
            下一題
          </button>
        </div>

        {/* Progress dots */}
        <div className="flex flex-wrap gap-2 justify-center">
          {sortedQuestions.map((q, idx) => {
            const status = getStatus(q.id)
            const isActive = idx === currentIndex
            return (
              <button
                key={q.id}
                onClick={() => { setCurrentIndex(idx); setInputText('') }}
                className="w-4 h-4 rounded-full transition-all"
                style={{
                  backgroundColor: STATUS_COLORS[status],
                  border: isActive ? '2px solid #3D3229' : '2px solid transparent',
                  transform: isActive ? 'scale(1.3)' : 'scale(1)',
                }}
                title={`第 ${q.question_number} 題`}
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}
