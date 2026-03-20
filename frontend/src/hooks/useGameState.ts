import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export interface GameState {
  id: number
  current_question: number
  status: 'waiting' | 'secret_santa' | 'drawing_relay' | 'quiz_active' | 'quiz_revealing' | 'oh_my_goose' | 'guess_who' | 'awards'
  updated_at: string
}

export function useGameState() {
  const [gameState, setGameState] = useState<GameState | null>(null)

  useEffect(() => {
    // Initial load
    supabase
      .from('quiz_game_state')
      .select('*')
      .single()
      .then(({ data }) => {
        if (data) setGameState(data)
      })

    // Realtime subscription
    const channel = supabase
      .channel('quiz_game_state_changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_game_state' },
        (payload) => {
          setGameState(payload.new as GameState)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  return gameState
}
