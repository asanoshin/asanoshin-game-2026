import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export interface EventScore {
  id: number
  team_id: number
  game_name: string
  score: number
}

export function useScoreboard() {
  const [scores, setScores] = useState<EventScore[]>([])

  useEffect(() => {
    // Initial load
    supabase
      .from('quiz_event_scores')
      .select('*')
      .then(({ data }) => {
        if (data) setScores(data)
      })

    // Realtime subscription
    const channel = supabase
      .channel('quiz_event_scores_changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_event_scores' },
        () => {
          // Re-fetch all scores on any change
          supabase
            .from('quiz_event_scores')
            .select('*')
            .then(({ data }) => {
              if (data) setScores(data)
            })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  return scores
}
