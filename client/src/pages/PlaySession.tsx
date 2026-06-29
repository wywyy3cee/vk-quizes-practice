import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getSocket } from '../api/socket';

export default function PlaySession() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const savedStateRaw = sessionStorage.getItem('playState');
  const savedState = savedStateRaw ? JSON.parse(savedStateRaw) : {};
  const isHost = (location.state as any)?.isHost || savedState.isHost || false;
  const roomCode = (location.state as any)?.roomCode || savedState.roomCode || '------';
  const nickname = (location.state as any)?.nickname || savedState.nickname || user?.displayName || 'Аноним';
  
  const [phase, setPhase] = useState<'lobby' | 'active' | 'ended' | 'finished'>('lobby');
  const [participants, setParticipants] = useState<any[]>([]);
  const [question, setQuestion] = useState<any>(null);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [correctIds, setCorrectIds] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState(0);
  const [btnState, setBtnState] = useState<'idle' | 'selected' | 'result'>('idle');
  const [submitting, setSubmitting] = useState(false);

  const questionRef = useRef(question);
  questionRef.current = question;
  const rafRef = useRef<number | null>(null);
  const [joinError, setJoinError] = useState('');

  const socket = getSocket();

  const startTimer = useCallback((startedAt: number, duration: number) => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const update = () => {
      const left = Math.max(0, Math.round((duration - (Date.now() - startedAt)) / 1000));
      setTimeLeft(left);
      if (left > 0) rafRef.current = requestAnimationFrame(update);
    };
    update();
  }, []);

  useEffect(() => {
    if (roomCode === '------') return;

    const joinRoom = () => {
      console.log('[CLIENT] Подключаемся к комнате:', roomCode);
      setJoinError('');
      socket.emit('room:join', { roomCode, nickname });
    };

    const onList = (data: { participants: any[] }) => setParticipants(data.participants);
    const onJoined = (data: { session: { status: string } }) => {
      console.log('[CLIENT] Статус комнаты:', data.session.status);
      if (data.session.status === 'ACTIVE' && !questionRef.current) setPhase('lobby');
    };
    const onError = (data: { message: string }) => setJoinError(data.message);
    const onQStart = (q: any) => {
      console.log("[CLIENT] Получен вопрос!");
      setQuestion(q); setLeaderboard([]); setCorrectIds([]); setSelectedIds([]); 
      setBtnState('idle');
      setSubmitting(false);
      setPhase('active');
      startTimer(q.serverStartedAt, q.durationMs);
    };
    
    const onQEnd = (data: { correctOptionIds: string[], leaderboard: any[] }) => {
      console.log("[CLIENT] ПОЛУЧЕН СИГНАЛ ОКОНЧАНИЯ! Правильные:", data.correctOptionIds);
      setBtnState('result'); 
      setCorrectIds(data.correctOptionIds); 
      setLeaderboard(data.leaderboard);
      setSubmitting(false);
      setTimeout(() => setPhase('ended'), 2500); 
    };

    const onFinished = (data: { finalLeaderboard: any[] }) => {
      console.log("[CLIENT] ИГРА ОКОНЧЕНА");
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      sessionStorage.removeItem('playState');
      setPhase('finished'); setLeaderboard(data.finalLeaderboard);
    };

    socket.on('connect', joinRoom);
    socket.on('room:participant_list', onList);
    socket.on('room:joined', onJoined);
    socket.on('error', onError);
    socket.on('quiz:question_started', onQStart);
    socket.on('quiz:question_ended', onQEnd);
    socket.on('quiz:finished', onFinished);

    if (socket.connected) joinRoom();

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      socket.off('connect', joinRoom);
      socket.off('room:participant_list', onList);
      socket.off('room:joined', onJoined);
      socket.off('error', onError);
      socket.off('quiz:question_started', onQStart);
      socket.off('quiz:question_ended', onQEnd);
      socket.off('quiz:finished', onFinished);
    };
  }, [socket, startTimer, roomCode, nickname]);

  const handleAnswer = (optId: string) => {
    if (btnState !== 'idle' || phase !== 'active') return;
    if (questionRef.current?.choiceType === 'MULTIPLE') {
      setSelectedIds((prev) => prev.includes(optId) ? prev.filter((id) => id !== optId) : [...prev, optId]);
      return;
    }
    console.log("[CLIENT] Клик по кнопке:", optId);
    setSelectedIds([optId]);
    setBtnState('selected');
    setSubmitting(true);
    socket.emit('participant:submit_answer', { 
      sessionId: id, 
      questionId: questionRef.current.questionId, 
      selectedOptionIds: [optId] 
    });
  };

  const submitMultipleAnswer = () => {
    if (phase !== 'active' || btnState !== 'idle' || questionRef.current?.choiceType !== 'MULTIPLE' || selectedIds.length === 0) return;
    setBtnState('selected');
    setSubmitting(true);
    socket.emit('participant:submit_answer', {
      sessionId: id,
      questionId: questionRef.current.questionId,
      selectedOptionIds: selectedIds,
    });
  };

  if (phase === 'finished') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-primary to-primary-hover flex items-center justify-center p-4">
        <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl p-8 text-center">
          <h1 className="text-4xl font-extrabold text-text mb-2">Игра окончена!</h1>
          <p className="text-text-secondary mb-8">Победитель определён</p>
          <div className="space-y-3 text-left">
            {leaderboard.map((p, i) => (
              <div key={p.id} className={`flex items-center gap-4 p-4 rounded-xl ${i === 0 ? 'bg-yellow-50 border-2 border-yellow-400' : 'bg-bg'}`}>
                <span className={`text-2xl font-bold w-8 text-center ${i === 0 ? 'text-yellow-500' : 'text-text-secondary'}`}>{i + 1}</span>
                <span className="flex-1 font-bold text-text truncate">{p.nickname}</span>
                <span className="font-bold text-primary">{p.score} очков</span>
              </div>
            ))}
          </div>
          <button onClick={() => { sessionStorage.removeItem('playState'); navigate('/'); }} className="mt-8 w-full bg-primary hover:bg-primary-hover text-white font-bold py-3 rounded-xl transition-colors">На главную</button>
        </div>
      </div>
    );
  }

  if (phase === 'ended') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-primary to-primary-hover flex items-center justify-center p-4">
        <div className="w-full max-w-lg text-center text-white">
          <h2 className="text-3xl font-extrabold mb-6">Топ игроков</h2>
          <div className="space-y-2 mb-8">
            {leaderboard.map((p, i) => (
              <div key={p.id} className="bg-white/10 backdrop-blur rounded-xl p-3 flex justify-between items-center">
                <span className="font-bold">#{i + 1} {p.nickname}</span>
                <span className="font-bold">{p.score}</span>
              </div>
            ))}
          </div>
          {isHost && (
            <button onClick={() => socket.emit('host:next_question', { sessionId: id })} className="bg-white text-primary font-extrabold py-4 px-8 rounded-2xl hover:bg-gray-100 transition-colors shadow-lg">Следующий вопрос</button>
          )}
          {!isHost && <p className="text-white/70 animate-pulse">Ожидание следующего вопроса...</p>}
        </div>
      </div>
    );
  }

  if (phase === 'active' && question) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-primary to-primary-hover flex flex-col p-4">
        <div className="w-full max-w-2xl mx-auto my-auto text-white">
          <div className="flex justify-between items-end mb-4">
            <span className="text-sm opacity-80">Вопрос {question.questionIndex + 1} / {question.totalQuestions}</span>
            <span className={`text-5xl font-extrabold tabular-nums ${timeLeft <= 5 ? 'text-error animate-pulse' : ''}`}>{timeLeft}</span>
          </div>
          
          <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 mb-6 min-h-[100px] flex items-center justify-center">
            <h2 className="text-2xl font-bold text-center">{question.prompt}</h2>
          </div>
          {question.choiceType === 'MULTIPLE' && (
            <p className="mb-4 text-sm font-semibold text-white/90">
              Выберите несколько вариантов ответа
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {question.options.map((opt: any) => {
              const isSelected = selectedIds.includes(opt.id);
              const isCorrect = correctIds.includes(opt.id);
              
              let style: React.CSSProperties = {
                backgroundColor: 'white', 
                color: '#111827', 
                border: '4px solid transparent',
                outline: 'none',
                userSelect: 'none',
                cursor: btnState === 'idle' ? 'pointer' : 'default',
                pointerEvents: btnState === 'idle' ? 'auto' : 'none',
              };

              if (btnState === 'idle' && question.choiceType === 'MULTIPLE' && isSelected) {
                style.border = '4px solid #000000';
                style.boxShadow = '0 4px 12px rgba(0,0,0,0.2)';
              } else if (btnState === 'selected' && isSelected) {
                style.border = '6px solid #000000';
                style.transform = 'scale(1.05)';
                style.boxShadow = '0 4px 15px rgba(0,0,0,0.3)';
              } else if (btnState === 'result') {
                style.border = '4px solid white';
                if (isCorrect) {
                  style.backgroundColor = '#10B981'; 
                  style.color = 'white';
                  style.transform = 'scale(1.05)';
                } else if (isSelected) {
                  style.backgroundColor = '#EF4444'; 
                  style.color = 'white';
                  style.transform = 'scale(1.05)';
                } else {
                  style.backgroundColor = '#E5E7EB'; 
                  style.color = '#9CA3AF';
                }
              }

              return (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => handleAnswer(opt.id)}
                  className="text-left font-bold p-4 rounded-xl"
                  style={style}
                >
                  {opt.label || '(Картинка)'}
                </button>
              );
            })}
          </div>
          {question.choiceType === 'MULTIPLE' && (
            <button
              type="button"
              onClick={submitMultipleAnswer}
              disabled={selectedIds.length === 0 || btnState !== 'idle'}
              className="mt-4 w-full bg-white text-primary font-bold py-3 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? 'Ответ отправлен' : 'Подтвердить ответ'}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md text-center">
        <h1 className="text-5xl font-extrabold text-primary mb-2">Ожидание</h1>
        <p className="text-text-secondary mb-8">Игроки подключаются к комнате</p>
        <div className="bg-white rounded-2xl border border-border-c p-6 shadow-sm mb-6">
          <p className="text-sm text-text-secondary mb-2">КОД КОМНАТЫ</p>
          <p className="text-6xl font-extrabold tracking-[0.2em] text-text mb-6">{roomCode}</p>
          <div className="border-t border-border-c pt-4">
            <p className="text-sm text-text-secondary mb-3">Подключено ({participants.length})</p>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {participants.map((p) => (
                <div key={p.id} className="bg-bg rounded-lg py-2 px-3 text-sm font-medium text-text flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-primary/20 text-primary text-xs flex items-center justify-center font-bold">{p.nickname[0].toUpperCase()}</div>
                  {p.nickname}
                </div>
              ))}
            </div>
          </div>
        </div>
        {joinError && (
          <div className="bg-error/10 text-error text-sm px-4 py-3 rounded-lg mb-4">{joinError}</div>
        )}
        {isHost && (
          <button onClick={() => socket.emit('host:next_question', { sessionId: id })} className="w-full bg-primary hover:bg-primary-hover text-white font-bold py-4 rounded-xl transition-colors shadow-lg text-lg">Начать игру</button>
        )}
        {!isHost && <p className="text-text-secondary animate-pulse">Ждем, пока хост начнет игру...</p>}
      </div>
    </div>
  );
}
