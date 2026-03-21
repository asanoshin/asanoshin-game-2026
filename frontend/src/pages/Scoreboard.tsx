import { motion, AnimatePresence } from 'framer-motion'
import { useScoreboard } from '../hooks/useScoreboard'
import { useGameState } from '../hooks/useGameState'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'

interface Team {
  id: number
  name: string
  created_at: string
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

const GAMES = [
  { label: '小天使小主人', key: 'secret_santa', color: '#D4725C' },
  { label: '畫圖接龍', key: 'drawing_relay', color: '#5B8FA8' },
  { label: '團隊答題', key: 'quiz', color: '#C4A24E' },
  { label: '我的老天鵝', key: 'oh_my_goose', color: '#6B8E5A' },
  { label: '猜猜我是誰', key: 'guess_who', color: '#A0917B' },
]

const GAME_ORDER = ['secret_santa', 'drawing_relay', 'quiz', 'oh_my_goose', 'guess_who']

const TEAM_COLORS: Record<number, { name: string; color: string }> = {
  1: { name: 'coral', color: '#D4725C' },
  2: { name: 'ocean', color: '#5B8FA8' },
  3: { name: 'forest', color: '#6B8E5A' },
  4: { name: 'gold', color: '#C4A24E' },
}

const MEDAL = ['🥇', '🥈', '🥉']

export default function Scoreboard() {
  const scores = useScoreboard()
  const gameState = useGameState()
  const [teams, setTeams] = useState<Team[]>([])
  const [questions, setQuestions] = useState<Question[]>([])
  const [currentAnswers, setCurrentAnswers] = useState<Answer[]>([])

  useEffect(() => {
    api.get<Team[]>('/api/teams').then(setTeams).catch(console.error)
    api.get<Question[]>('/api/questions/all').then(setQuestions).catch(console.error)
  }, [])

  // Fetch answers for current question when in quiz_active or quiz_revealing
  const currentQuestionNum = gameState?.current_question ?? 0
  const currentQuestion = questions.find((q) => q.question_number === currentQuestionNum)
  const currentQuestionId = currentQuestion?.id

  useEffect(() => {
    if (currentQuestionId && (gameState?.status === 'quiz_active' || gameState?.status === 'quiz_revealing')) {
      api.get<Answer[]>(`/api/answers/question/${currentQuestionId}`).then(setCurrentAnswers).catch(console.error)
      // Poll for answer updates every 3 seconds during quiz
      const interval = setInterval(() => {
        api.get<Answer[]>(`/api/answers/question/${currentQuestionId}`).then(setCurrentAnswers).catch(console.error)
      }, 3000)
      return () => clearInterval(interval)
    }
  }, [currentQuestionId, gameState?.status])

  const getScore = (teamId: number, gameKey: string) =>
    scores.find((s) => s.team_id === teamId && s.game_name === gameKey)?.score || 0

  const getTotal = (teamId: number) =>
    GAMES.reduce((sum, g) => sum + getScore(teamId, g.key), 0)

  const maxTotal = Math.max(...teams.map((t) => getTotal(t.id)), 1)

  const hasGameScores = (gameKey: string) =>
    teams.some((t) => getScore(t.id, gameKey) > 0)

  const status = gameState?.status || 'waiting'

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: '#F7F3EE', fontFamily: "'Noto Sans TC', sans-serif" }}>
      {/* Upper half: Bar chart */}
      <div className="flex-shrink-0 px-8 pt-8 pb-4">
        <div className="flex items-end justify-center gap-10" style={{ height: '280px' }}>
          {teams.map((team) => {
            const total = getTotal(team.id)
            const heightPct = total / maxTotal
            const teamColor = TEAM_COLORS[team.id]?.color || '#3D3229'

            return (
              <div key={team.id} className="flex flex-col items-center gap-2" style={{ width: '100px' }}>
                {/* Score label */}
                <motion.span
                  key={total}
                  className="text-3xl font-bold"
                  style={{ color: '#3D3229' }}
                  initial={{ scale: 1.4, color: teamColor }}
                  animate={{ scale: 1, color: '#3D3229' }}
                  transition={{ duration: 0.4 }}
                >
                  {total}
                </motion.span>

                {/* Stacked bar */}
                <motion.div
                  className="w-20 rounded-t-xl overflow-hidden flex flex-col-reverse"
                  animate={{ height: `${Math.max(heightPct * 220, 4)}px` }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                  style={{ minHeight: '4px' }}
                >
                  {GAMES.map((game) => {
                    const s = getScore(team.id, game.key)
                    const pct = s / (total || 1)
                    return (
                      <div
                        key={game.key}
                        style={{
                          height: `${pct * 100}%`,
                          backgroundColor: game.color,
                          minHeight: s > 0 ? '3px' : '0',
                        }}
                        title={`${game.label}: ${s}`}
                      />
                    )
                  })}
                </motion.div>

                {/* Team name + captain */}
                <div className="text-center">
                  <div
                    className="text-sm font-semibold px-3 py-1 rounded-full"
                    style={{ backgroundColor: `${teamColor}22`, color: teamColor }}
                  >
                    {team.name}
                  </div>
                  <div className="text-xs mt-1" style={{ color: '#A0917B' }}>
                    {(team as Team & { quiz_members?: { name: string }[] }).quiz_members?.[0]?.name || ''}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap justify-center gap-4 mt-4">
          {GAMES.map((g) => (
            <div key={g.key} className="flex items-center gap-1">
              <div className="w-3 h-3 rounded-full" style={{ backgroundColor: g.color }} />
              <span className="text-xs" style={{ color: '#A0917B' }}>{g.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Lower half: Status-based content */}
      <div className="flex-1 px-8 pb-4 flex flex-col">
        <AnimatePresence mode="wait">
          <motion.div
            key={status}
            className="flex-1 flex items-center justify-center"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.4 }}
          >
            {status === 'waiting' && <WaitingContent teams={teams} />}
            {status === 'secret_santa' && <GameCard title="小天使小主人" rules={['每個人都有一位神秘的小天使', '小天使在聚餐前已偷偷為你準備禮物', '現在請猜出誰是你的小天使！']} scoring="每猜對 1 人得 1 分（以組為單位加總）" />}
            {status === 'drawing_relay' && <GameCard title="畫圖接龍" rules={['一次兩組對抗，每組派 4 人', '第 1 人看題目畫圖 → 第 2 人猜答案', '第 3 人根據答案再畫 → 第 4 人猜最終答案']} scoring="每猜對一題得 2 分" />}
            {status === 'quiz_active' && <QuizActiveContent question={currentQuestion} answeredCount={currentAnswers.length} teamCount={teams.length} />}
            {status === 'quiz_revealing' && <QuizRevealContent question={currentQuestion} answers={currentAnswers} teams={teams} />}
            {status === 'oh_my_goose' && <GameCard title="我的老天鵝" rules={['分組對抗，一次兩組 PK', '每組派 4 人，一個人套中 3 個鵝就換下一個', '比哪一組最快全部完成！']} scoring="勝者得 5 分 / 敗者得 2 分" />}
            {status === 'guess_who' && <GameCard title="猜猜我是誰" rules={['每組輪流上台表演，其他三組猜是誰', '共三輪，每輪公布答案與即時分數', '猜對得 3 分（每隊最多猜 3 次，最高 9 分）', '若全部猜對，則表演組扣 2 分']} scoring="猜對 3 分 / 全猜對則表演組 -2 分" />}
            {status === 'awards' && <AwardsContent teams={teams} getTotal={getTotal} />}
          </motion.div>
        </AnimatePresence>

        {/* Progress indicator */}
        <div className="flex justify-center gap-3 py-4">
          {GAME_ORDER.map((gameKey) => (
            <div
              key={gameKey}
              className="text-lg"
              style={{ color: hasGameScores(gameKey) ? '#3D3229' : '#E8E0D4' }}
              title={GAMES.find((g) => g.key === gameKey)?.label}
            >
              {hasGameScores(gameKey) ? '●' : '○'}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

const WAITING_SCHEDULE = [
  { name: '小天使小主人', time: '6:40 - 7:00', star: true },
  { name: '抽獎 1', time: '7:00 - 7:10', star: false },
  { name: '畫圖接龍', time: '7:10 - 7:30', star: true },
  { name: '抽獎 2', time: '7:30 - 7:40', star: false },
  { name: '團隊答題', time: '7:40 - 7:55', star: true },
  { name: '我的老天鵝', time: '7:55 - 8:15', star: true },
  { name: '抽獎 3', time: '8:15 - 8:25', star: false },
  { name: '猜猜我是誰', time: '8:25 - 8:45', star: true },
  { name: '頒獎', time: '8:45 - 8:55', star: false },
  { name: '抽獎 4', time: '8:55 - 9:05', star: false },
]

function WaitingContent({ teams }: { teams: Team[] }) {
  return (
    <div className="text-center w-full max-w-5xl">
      <div className="text-3xl mb-3" style={{ opacity: 0.4 }}>🌿 🍵 🌿</div>
      <motion.h2
        className="text-5xl font-bold mb-2"
        style={{ color: '#3D3229', letterSpacing: '3px' }}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6 }}
      >
        晨安晨心 2026 春酒
      </motion.h2>
      <motion.p
        className="text-xl mb-8"
        style={{ color: '#A0917B' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3, duration: 0.6 }}
      >
        即將開始，請各組就位
      </motion.p>

      <div className="flex gap-6">
        {/* Left: Teams */}
        <div className="flex-1 grid grid-cols-2 gap-4">
          {teams.map((team, idx) => {
            const teamColor = TEAM_COLORS[team.id]?.color || '#3D3229'
            const members = (team as Team & { quiz_members?: { name: string; role: string }[] }).quiz_members || []
            return (
              <motion.div
                key={team.id}
                className="rounded-2xl p-5 text-left"
                style={{ backgroundColor: '#FFFFFF', border: `2px solid #E8E0D4` }}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 + idx * 0.15, duration: 0.4 }}
              >
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: teamColor }} />
                  <span className="text-xl font-bold" style={{ color: teamColor }}>{team.name}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {members.map((m) => (
                    <span key={m.name} className="text-base" style={{ color: '#3D3229' }}>
                      {m.name}
                      <span className="text-xs ml-1 px-1.5 py-0.5 rounded" style={{ backgroundColor: '#F2EDE6', color: '#A0917B' }}>
                        {m.role?.replace('人員', '')}
                      </span>
                    </span>
                  ))}
                </div>
              </motion.div>
            )
          })}
        </div>

        {/* Right: Schedule */}
        <motion.div
          className="rounded-2xl p-5 text-left flex-shrink-0"
          style={{ backgroundColor: '#FFFFFF', border: '2px solid #E8E0D4', width: '280px' }}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.8, duration: 0.4 }}
        >
          <div className="text-lg font-bold mb-4" style={{ color: '#3D3229' }}>活動流程</div>
          <div className="flex flex-col gap-1.5">
            {WAITING_SCHEDULE.map((item, i) => (
              <div key={i} className="flex items-center gap-2 text-sm" style={{ color: item.star ? '#3D3229' : '#A0917B' }}>
                <span className="w-20 flex-shrink-0 font-mono text-xs" style={{ color: '#A0917B' }}>{item.time.split(' - ')[0]}</span>
                <span className={item.star ? 'font-medium' : ''}>{item.star ? '★ ' : ''}{item.name}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  )
}

function GameCard({ title, rules, scoring }: { title: string; rules: string[]; scoring: string }) {
  return (
    <motion.div
      className="rounded-2xl p-10 text-center max-w-xl w-full"
      style={{ backgroundColor: '#FFFFFF', border: '2px solid #E8E0D4' }}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
    >
      <h2 className="text-4xl font-bold mb-6" style={{ color: '#3D3229' }}>
        {title}
      </h2>
      <div className="flex flex-col gap-2 mb-6">
        {rules.map((rule, i) => (
          <motion.div
            key={i}
            className="flex items-start gap-3 text-left px-4"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 + i * 0.15, duration: 0.3 }}
          >
            <span className="text-lg font-bold flex-shrink-0" style={{ color: '#C4A24E' }}>{i + 1}.</span>
            <span className="text-lg leading-relaxed" style={{ color: '#3D3229' }}>{rule}</span>
          </motion.div>
        ))}
      </div>
      <div
        className="inline-block px-5 py-2.5 rounded-full text-base font-semibold"
        style={{ backgroundColor: '#F7F3EE', color: '#C4A24E', border: '1px solid #E8E0D4' }}
      >
        {scoring}
      </div>
    </motion.div>
  )
}

function QuizActiveContent({ question, answeredCount, teamCount }: { question?: Question; answeredCount: number; teamCount: number }) {
  return (
    <div className="text-center max-w-2xl w-full">
      <div className="text-sm font-semibold mb-4" style={{ color: '#A0917B' }}>
        第 {question?.question_number || '-'} 題
      </div>
      <motion.div
        className="rounded-2xl p-8 mb-4"
        style={{ backgroundColor: '#FFFFFF', border: '2px solid #E8E0D4' }}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
      >
        <p className="text-2xl font-medium leading-relaxed" style={{ color: '#3D3229' }}>
          {question?.question_text || '等待題目...'}
        </p>
      </motion.div>
      <div className="text-sm" style={{ color: '#A0917B' }}>
        已作答：{answeredCount} / {teamCount} 組
      </div>
    </div>
  )
}

function QuizRevealContent({ question, answers, teams }: { question?: Question; answers: Answer[]; teams: Team[] }) {
  return (
    <div className="max-w-3xl w-full">
      <div className="text-center mb-6">
        <div className="text-sm font-semibold mb-2" style={{ color: '#A0917B' }}>
          第 {question?.question_number || '-'} 題
        </div>
        <p className="text-xl font-medium mb-4" style={{ color: '#3D3229' }}>
          {question?.question_text}
        </p>
        <motion.div
          className="inline-block px-6 py-3 rounded-xl text-lg font-bold"
          style={{ backgroundColor: '#6B8E5A', color: '#FFFFFF' }}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        >
          {question?.correct_answer || '-'}
        </motion.div>
      </div>

      <div className="grid grid-cols-4 gap-3">
        {teams.map((team, idx) => {
          const teamColor = TEAM_COLORS[team.id]?.color || '#3D3229'
          const ans = answers.find((a) => a.team_id === team.id)
          return (
            <motion.div
              key={team.id}
              className="rounded-xl p-4 text-center"
              style={{ backgroundColor: '#FFFFFF', border: `2px solid ${teamColor}` }}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.15, duration: 0.3 }}
            >
              <div className="font-semibold text-sm mb-2" style={{ color: teamColor }}>
                {team.name}
              </div>
              <div className="text-base mb-2" style={{ color: '#3D3229' }}>
                {ans?.answer_text || '未作答'}
              </div>
              {ans && (
                <motion.div
                  className="text-2xl"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: idx * 0.15 + 0.3, type: 'spring' }}
                >
                  {ans.is_correct === true ? (
                    <span style={{ color: '#6B8E5A' }}>✓</span>
                  ) : ans.is_correct === false ? (
                    <span style={{ color: '#D4725C' }}>✕</span>
                  ) : (
                    <span style={{ color: '#A0917B' }}>?</span>
                  )}
                </motion.div>
              )}
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

function AwardsContent({ teams, getTotal }: { teams: Team[]; getTotal: (teamId: number) => number }) {
  const rankedTeams = [...teams].sort((a, b) => getTotal(b.id) - getTotal(a.id))

  return (
    <div className="flex justify-center gap-8">
      {rankedTeams.map((team, idx) => {
        const teamColor = TEAM_COLORS[team.id]?.color || '#3D3229'
        const total = getTotal(team.id)
        return (
          <motion.div
            key={team.id}
            className="flex flex-col items-center p-8 rounded-2xl"
            style={{
              backgroundColor: '#FFFFFF',
              border: `3px solid ${teamColor}`,
              minWidth: '160px',
            }}
            initial={{ opacity: 0, y: 40, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: idx === 0 ? 1.1 : 1 }}
            transition={{ delay: (rankedTeams.length - 1 - idx) * 0.3, duration: 0.5, type: 'spring' }}
          >
            <motion.span
              className="text-5xl mb-3"
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ delay: (rankedTeams.length - 1 - idx) * 0.3 + 0.3, type: 'spring', stiffness: 200 }}
            >
              {MEDAL[idx] || `#${idx + 1}`}
            </motion.span>
            <div className="font-bold text-xl mb-2" style={{ color: teamColor }}>
              {team.name}
            </div>
            <motion.div
              className="text-4xl font-bold"
              style={{ color: '#3D3229' }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: (rankedTeams.length - 1 - idx) * 0.3 + 0.5, duration: 0.3 }}
            >
              {total}
            </motion.div>
            <div className="text-sm mt-1" style={{ color: '#A0917B' }}>分</div>
          </motion.div>
        )
      })}
    </div>
  )
}
