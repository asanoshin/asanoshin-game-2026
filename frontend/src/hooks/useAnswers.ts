import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export interface Answer {
  id: number
  team_id: number
  question_id: number
  answer_text: string
  is_correct: boolean | null
  submitted_at: string
  judged_at: string | null
}

export function useAnswers(teamId?: number) {
  const [answers, setAnswers] = useState<Answer[]>([])

  useEffect(() => {
    // Build query
    let query = supabase.from('quiz_answers').select('*')
    if (teamId !== undefined) {
      query = query.eq('team_id', teamId)
    }

    // Initial load
    query.then(({ data }) => {
      if (data) setAnswers(data)
    })

    // Realtime subscription
    const channelName = teamId !== undefined ? `quiz_answers_${teamId}` : 'quiz_answers_all'
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_answers' },
        () => {
          // Re-fetch on any change
          let refetchQuery = supabase.from('quiz_answers').select('*')
          if (teamId !== undefined) {
            refetchQuery = refetchQuery.eq('team_id', teamId)
          }
          refetchQuery.then(({ data }) => {
            if (data) setAnswers(data)
          })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [teamId])

  return answers
}
