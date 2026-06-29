import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getSessionByCode, type SessionInfo } from '../api/sessions';
import vkLogo from '../assets/vk-logo.svg';

export default function JoinSession() {
  const { code } = useParams<{ code: string }>();
  const [roomCode, setRoomCode] = useState(code?.toUpperCase() || '');
  const [nickname, setNickname] = useState('');
  const [sessionInfo, setSessionInfo] = useState<SessionInfo | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleLookup = async () => {
    if (roomCode.length !== 6) return;
    setError(''); setLoading(true);
    try {
      const info = await getSessionByCode(roomCode);
      setSessionInfo(info);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Комната не найдена');
      setSessionInfo(null);
    } finally { setLoading(false); }
  };

  const handleJoin = () => {
    if (!sessionInfo) return;
    sessionStorage.setItem('playState', JSON.stringify({ roomCode, isHost: false, nickname: nickname || user?.displayName || 'Аноним' }));
    navigate(`/play/${sessionInfo.id}`);
  };

  useEffect(() => {
    if (code && code.length === 6) {
      setRoomCode(code.toUpperCase());
      handleLookup();
    }
  }, [code]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
      </div>
      <div className="w-full max-w-md relative">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3">
            <img src={vkLogo} alt="VK Logo" className="w-10 h-10 rounded-xl" />
            <h1 className="text-3xl font-extrabold tracking-tight text-text">VK Квизы</h1>
          </div>
          <p className="text-text-secondary mt-2">Введите код комнаты</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-border-c p-8 space-y-5">
          {error && <div className="bg-error/10 text-error text-sm px-4 py-3 rounded-lg">{error}</div>}
          <div>
            <label className="block text-sm font-medium text-text mb-1.5">Код комнаты</label>
            <input type="text" maxLength={6} value={roomCode} onChange={(e) => setRoomCode(e.target.value.toUpperCase())} onBlur={handleLookup} onKeyDown={(e) => e.key === 'Enter' && handleLookup()} className="w-full px-4 py-3 rounded-lg border border-border-c bg-bg text-text text-center text-2xl font-bold tracking-[0.3em] placeholder:text-text-secondary/30 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors uppercase" placeholder="ABCDEF" />
          </div>
          {loading && <div className="flex justify-center py-2"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>}
          {sessionInfo && !loading && (
            <>
              <div className="bg-bg rounded-lg p-4 border border-border-c">
                <p className="font-semibold text-text truncate">{sessionInfo.quizTitle}</p>
                <p className="text-sm text-text-secondary mt-1">Ожидание: {sessionInfo.participantCount || 0} чел.</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-text mb-1.5">Ваше имя (необязательно)</label>
                <input type="text" value={nickname} onChange={(e) => setNickname(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-border-c bg-bg text-text placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors" placeholder={user?.displayName || 'Аноним'} />
              </div>
              <button onClick={handleJoin} disabled={sessionInfo.status === 'FINISHED'} className="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-3 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed">Войти в комнату</button>
            </>
          )}
        </div>
        <div className="mt-4 text-center"><button onClick={() => navigate('/')} className="text-sm text-text-secondary hover:text-text transition-colors">На главную</button></div>
      </div>
    </div>
  );
}
