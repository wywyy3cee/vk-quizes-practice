import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchMyParticipations, type Participation } from '../api/me';
import vkLogo from '../assets/vk-logo.svg';

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex-1 bg-bg rounded-xl p-4 text-center">
      <div className="text-2xl font-extrabold text-text">{value}</div>
      <div className="text-xs text-text-secondary mt-1">{label}</div>
    </div>
  );
}

export default function Profile() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [participations, setParticipations] = useState<Participation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMyParticipations()
      .then(setParticipations)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const totalScore = participations.reduce((sum, p) => sum + p.score, 0);
  const bestScore = participations.length > 0 ? Math.max(...participations.map((p) => p.score)) : 0;
  const initials = user?.displayName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) ?? '?';

  return (
    <div className="min-h-screen bg-bg">
      {/* Header */}
      <header className="bg-white border-b border-border-c sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src={vkLogo} alt="VK Logo" className="w-8 h-8 rounded-lg" />
            <div className="flex items-end gap-1.5">
              <h1 className="text-xl font-bold tracking-tight text-text">VK Квизы</h1>
              <span className="text-[7px] text-text-secondary mb-0.5">unofficial</span>
            </div>
          </div>
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-1.5 text-sm text-text-secondary hover:text-text transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Назад
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-8 space-y-6">

        {/* User card */}
        <div className="bg-white rounded-2xl border border-border-c p-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
              <span className="text-2xl font-extrabold text-primary">{initials}</span>
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-text truncate">{user?.displayName}</h2>
              <p className="text-sm text-text-secondary truncate">{user?.email}</p>
            </div>
          </div>

          <div className="flex gap-3 mt-5">
            <StatCard label="квизов сыграно" value={participations.length} />
            <StatCard label="всего очков" value={totalScore.toLocaleString('ru-RU')} />
            <StatCard label="лучший результат" value={bestScore.toLocaleString('ru-RU')} />
          </div>
        </div>

        {/* History */}
        <div>
          <h3 className="text-lg font-bold text-text mb-3">История квизов</h3>

          {loading ? (
            <div className="flex justify-center py-16">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : participations.length === 0 ? (
            <div className="bg-white rounded-2xl border border-border-c p-10 text-center">
              <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-primary/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
              <p className="font-semibold text-text mb-1">Вы ещё не играли ни в один квиз</p>
              <p className="text-sm text-text-secondary mb-4">Войдите в комнату по коду, чтобы начать</p>
              <button
                onClick={() => navigate('/join')}
                className="bg-primary hover:bg-primary-hover text-white font-semibold py-2.5 px-5 rounded-lg transition-colors"
              >
                Войти по коду
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {participations.map((p, idx) => {
                const rank = idx + 1;
                const isTop3 = rank <= 3;
                return (
                  <div
                    key={p.id}
                    className="bg-white rounded-xl border border-border-c p-4 flex items-center gap-4 hover:border-primary/30 hover:shadow-sm transition-all"
                  >
                    {/* Score badge */}
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 font-extrabold text-lg
                      ${p.score >= 800 ? 'bg-success/10 text-success' :
                        p.score >= 400 ? 'bg-warning/10 text-warning' :
                        'bg-bg text-text-secondary'}`}
                    >
                      {p.score >= 800 ? '🏆' : p.score >= 400 ? '⭐' : '🎯'}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-text truncate">{p.quizTitle}</p>
                      <div className="flex items-center gap-2 mt-0.5 text-xs text-text-secondary">
                        <span className="font-mono bg-bg px-1.5 py-0.5 rounded">{p.roomCode}</span>
                        <span>·</span>
                        <span>{formatDate(p.playedAt)}</span>
                        {p.nickname && (
                          <>
                            <span>·</span>
                            <span>как «{p.nickname}»</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Score */}
                    <div className="text-right shrink-0">
                      <div className="text-xl font-extrabold text-text">{p.score.toLocaleString('ru-RU')}</div>
                      <div className="text-xs text-text-secondary">очков</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
