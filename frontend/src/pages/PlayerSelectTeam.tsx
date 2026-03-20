import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'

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

const TEAM_COLORS: Record<number, { name: string; color: string }> = {
  1: { name: 'coral', color: '#D4725C' },
  2: { name: 'ocean', color: '#5B8FA8' },
  3: { name: 'forest', color: '#6B8E5A' },
  4: { name: 'gold', color: '#C4A24E' },
}

export default function PlayerSelectTeam() {
  const navigate = useNavigate()
  const [teams, setTeams] = useState<Team[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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
  }, [])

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
            return (
              <button
                key={team.id}
                onClick={() => navigate(`/play/${team.id}`)}
                className="p-4 rounded-xl text-left transition-transform hover:scale-105"
                style={{ backgroundColor: '#FFFFFF', border: `2px solid ${color}` }}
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
