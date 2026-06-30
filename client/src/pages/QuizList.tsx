import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchMyQuizzes, deleteQuiz, type Quiz } from '../api/quizzes';
import { createSession } from '../api/sessions';
import vkLogo from '../assets/vk-logo.svg';

export default function QuizList() {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]); const [loading, setLoading] = useState(true);
  const { user, logout } = useAuth(); const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false); const [roomCode, setRoomCode] = useState(''); const [sessionId, setSessionId] = useState(''); const [creating, setCreating] = useState(false);

  useEffect(() => { fetchMyQuizzes().then(setQuizzes).catch(console.error).finally(() => setLoading(false)); }, []);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation(); if (!confirm('Удалить этот квиз?')) return;
    try {
      await deleteQuiz(id);
      setQuizzes((q) => q.filter((quiz) => quiz.id !== id));
    } catch (err: any) {
      alert(err.response?.data?.error || 'Не удалось удалить квиз');
    }
  };

  const handleStart = async (e: React.MouseEvent, quizId: string) => {
    e.stopPropagation(); setCreating(true);
    try {
      const session = await createSession(quizId);
      setRoomCode(session.roomCode); setSessionId(session.id); setModalOpen(true);
    } catch (err: any) { alert(err.response?.data?.error || 'Ошибка запуска'); } finally { setCreating(false); }
  };

  const goToLobby = () => {
    sessionStorage.setItem('playState', JSON.stringify({ roomCode, isHost: true }));
    navigate(`/play/${sessionId}`);
  };

  return (
    <div className="min-h-screen">
      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setModalOpen(false)}>
          <div className="bg-white rounded-2xl p-8 max-w-sm w-full text-center shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-2xl font-bold text-text mb-2">Комната создана!</h2>
            <p className="text-text-secondary mb-6">Отправьте этот код игрокам</p>
            <div className="flex flex-col items-center justify-center mb-6">
              <span className="text-5xl font-extrabold tracking-[0.3em] text-primary text-center">{roomCode}</span>
              <button onClick={() => navigator.clipboard.writeText(roomCode)} className="mt-3 p-2 hover:bg-bg rounded-lg transition-colors" title="Копировать">
                <svg className="w-6 h-6 text-text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
              </button>
            </div>
            <button onClick={goToLobby} className="w-full bg-primary hover:bg-primary-hover text-white font-bold py-3 rounded-lg transition-colors mb-3">Перейти в лобби (Хост)</button>
            <button onClick={() => setModalOpen(false)} className="w-full text-text-secondary hover:text-text transition-colors py-2">Закрыть</button>
          </div>
        </div>
      )}

      <header className="bg-white border-b border-border-c sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src={vkLogo} alt="VK Logo" className="w-8 h-8 rounded-lg" />
            <div className="flex items-end gap-1.5">
              <h1 className="text-xl font-bold tracking-tight text-text">VK Квизы</h1>
              <span className="text-[7px] text-text-secondary mb-0.5">unofficial</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/profile')}
              className="flex items-center gap-2 text-sm text-text-secondary hover:text-text transition-colors"
              title="Профиль"
            >
              <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
                <span className="text-xs font-bold text-primary">
                  {user?.displayName?.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)}
                </span>
              </div>
              <span className="hidden sm:block">{user?.displayName}</span>
            </button>
            <button onClick={logout} className="text-sm text-text-secondary hover:text-error transition-colors">Выйти</button>
          </div>
        </div>
      </header>
      
      <main className="max-w-4xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-text">Мои квизы</h2>
            <p className="text-text-secondary text-sm mt-1">Создавайте и запускайте викторины</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => navigate('/join')} className="border border-border-c bg-white hover:bg-bg text-text font-medium py-2.5 px-4 rounded-lg transition-colors">
              Войти по коду
            </button>
            <button onClick={() => navigate('/quiz/new')} className="bg-primary hover:bg-primary-hover text-white font-semibold py-2.5 px-5 rounded-lg transition-colors flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
              <span className="hidden sm:inline">Новый квиз</span>
            </button>
          </div>
        </div>

        {loading ? <div className="flex justify-center py-20"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div> : quizzes.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-20 h-20 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <svg className="w-10 h-10 text-primary/60" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
            </div>
            <h3 className="text-lg font-semibold text-text mb-1">Пока нет квизов</h3>
            <button onClick={() => navigate('/quiz/new')} className="mt-4 bg-primary hover:bg-primary-hover text-white font-semibold py-2.5 px-5 rounded-lg transition-colors">Создать квиз</button>
          </div>
        ) : (
          <div className="space-y-3">
            {quizzes.map((quiz) => (
              <div key={quiz.id} onClick={() => navigate(`/quiz/${quiz.id}`)} className="bg-white rounded-xl border border-border-c p-5 hover:border-primary/30 hover:shadow-sm cursor-pointer transition-all group">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-text group-hover:text-primary transition-colors truncate">{quiz.title}</h3>
                    <div className="flex items-center gap-4 mt-3 text-xs text-text-secondary">
                      <span>{quiz.defaultTimePerQuestion}с на вопрос</span>
                      <span>{quiz._count?.sessions || 0} запусков</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={(e) => handleStart(e, quiz.id)} disabled={creating} className="p-2 text-success hover:bg-success/10 rounded-lg transition-colors" title="Запустить">
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                    </button>
                    <button onClick={(e) => handleDelete(quiz.id, e)} className="p-2 text-text-secondary hover:text-error hover:bg-error/10 rounded-lg transition-colors" title="Удалить">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
