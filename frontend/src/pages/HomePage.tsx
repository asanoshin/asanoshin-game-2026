import { useNavigate } from 'react-router-dom'

export default function HomePage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4" style={{ backgroundColor: '#F7F3EE' }}>
      <div className="max-w-md w-full text-center">
        <div className="text-4xl mb-4">🌿🍵</div>
        <h1 className="text-3xl font-bold mb-2" style={{ color: '#3D3229' }}>
          小組搶答大挑戰
        </h1>
        <p className="text-sm mb-8" style={{ color: '#A0917B' }}>
          晨安・晨心 ── 2026 年度團隊活動
        </p>

        <div className="flex flex-col gap-4">
          <button
            onClick={() => navigate('/play')}
            className="w-full py-5 rounded-xl font-semibold text-lg transition-opacity hover:opacity-80"
            style={{ backgroundColor: '#3D3229', color: '#F7F3EE' }}
          >
            我要答題
          </button>

          <button
            onClick={() => navigate('/host')}
            className="w-full py-5 rounded-xl font-semibold text-lg transition-opacity hover:opacity-80 border"
            style={{ backgroundColor: '#FFFFFF', color: '#3D3229', borderColor: '#E8E0D4' }}
          >
            主持人
          </button>

          <button
            onClick={() => navigate('/scoreboard')}
            className="w-full py-5 rounded-xl font-semibold text-lg transition-opacity hover:opacity-80 border"
            style={{ backgroundColor: '#FFFFFF', color: '#3D3229', borderColor: '#E8E0D4' }}
          >
            計分板
          </button>

          <button
            onClick={() => navigate('/results')}
            className="w-full py-5 rounded-xl font-semibold text-lg transition-opacity hover:opacity-80 border"
            style={{ backgroundColor: '#FFFFFF', color: '#3D3229', borderColor: '#E8E0D4' }}
          >
            查看結果
          </button>
        </div>
      </div>
    </div>
  )
}
