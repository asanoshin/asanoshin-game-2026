import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useGameState } from '../hooks/useGameState'
import { useAnswers } from '../hooks/useAnswers'

interface Question {
  id: number
  question_number: number
  category: string
  question_text: string
  created_at: string
}

interface Team {
  id: number
  name: string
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

export default function PlayerQuiz() {
  const { teamId } = useParams<{ teamId: string }>()
  const teamIdNum = teamId ? parseInt(teamId) : undefined
  const gameState = useGameState()
  const answers = useAnswers(teamIdNum)
  const [questions, setQuestions] = useState<Question[]>([])
  const [teamName, setTeamName] = useState<string>('')
  const [inputText, setInputText] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    // Use /api/questions (NOT /api/questions/all) - players shouldn't see answers
    api.get<Question[]>('/api/questions').then(setQuestions).catch(console.error)
    // Fetch team name
    if (teamIdNum !== undefined) {
      api.get<Team[]>('/api/teams').then((teams) => {
        const team = teams.find((t) => t.id === teamIdNum)
        if (team) setTeamName(team.name)
      }).catch(console.error)
    }
  }, [teamIdNum])

  const currentQuestionNum = gameState?.current_question ?? 0
  const currentQuestion = questions.find((q) => q.question_number === currentQuestionNum)
  const currentQuestionId = currentQuestion?.id

  const currentAnswer = answers.find((a) => a.question_id === currentQuestionId)
  const hasSubmitted = !!currentAnswer

  const getStatus = (questionId: number) => {
    const ans = answers.find((a) => a.question_id === questionId)
    if (!ans) return 'unanswered'
    if (ans.is_correct === true) return 'correct'
    if (ans.is_correct === false) return 'wrong'
    return 'submitted'
  }

  const handleSubmit = async () => {
    if (!inputText.trim() || hasSubmitted || !teamIdNum || !currentQuestionId) return
    setSubmitting(true)
    try {
      await api.post('/api/answers', {
        team_id: teamIdNum,
        question_id: currentQuestionId,
        answer_text: inputText.trim(),
      })
      setInputText('')
    } catch (e) {
      console.error(e)
    } finally {
      setSubmitting(false)
    }
  }

  const isRevealing = gameState?.status === 'quiz_revealing'
  const teamColor = teamIdNum ? TEAM_COLORS[teamIdNum]?.color || '#3D3229' : '#3D3229'

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: '#F7F3EE' }}>
      <div className="max-w-sm w-full mx-auto flex flex-col flex-1 px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <span
            className="px-3 py-1 rounded-full text-sm font-semibold"
            style={{ backgroundColor: teamColor, color: '#FFFFFF' }}
          >
            {teamName || teamId}
          </span>
          <span className="text-sm" style={{ color: '#A0917B' }}>
            {currentQuestionNum} / {questions.length}
          </span>
        </div>

        {/* Question */}
        <div
          className="flex-1 rounded-xl p-6 mb-6"
          style={{ backgroundColor: '#FFFFFF', border: '1px solid #E8E0D4' }}
        >
          <div className="text-xs font-semibold mb-3" style={{ color: '#A0917B' }}>
            第 {currentQuestionNum} 題
          </div>
          <p className="text-lg font-medium leading-relaxed" style={{ color: '#3D3229' }}>
            {currentQuestion?.question_text || '等待題目...'}
          </p>

          {/* Reveal answer - players can't see correct_answer since we use /api/questions */}
          {isRevealing && currentAnswer && (
            <div className="mt-4 pt-4" style={{ borderTop: '1px solid #E8E0D4' }}>
              <div className="mt-2 flex items-center gap-2">
                <span className="text-sm" style={{ color: '#A0917B' }}>你的回答：{currentAnswer.answer_text}</span>
                <span className="text-lg">
                  {currentAnswer.is_correct === true ? '✓' : currentAnswer.is_correct === false ? '✕' : '?'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        {!isRevealing && (
          <div className="flex gap-2 mb-6">
            <input
              type="text"
              value={hasSubmitted ? currentAnswer?.answer_text || '' : inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={hasSubmitted || submitting}
              placeholder={hasSubmitted ? '已提交' : '輸入答案...'}
              className="flex-1 px-4 py-3 rounded-xl outline-none text-sm"
              style={{
                backgroundColor: hasSubmitted ? '#F0EDE8' : '#FFFFFF',
                border: '1px solid #E8E0D4',
                color: '#3D3229',
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
            />
            <button
              onClick={handleSubmit}
              disabled={hasSubmitted || submitting || !inputText.trim()}
              className="px-4 py-3 rounded-xl font-semibold text-sm transition-opacity disabled:opacity-40"
              style={{ backgroundColor: '#3D3229', color: '#F7F3EE' }}
            >
              {hasSubmitted ? '已提交' : '提交'}
            </button>
          </div>
        )}

        {/* Progress dots */}
        <div className="flex flex-wrap gap-2 justify-center">
          {questions.map((q) => {
            const status = getStatus(q.id)
            const isActive = q.question_number === currentQuestionNum
            return (
              <div
                key={q.id}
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
