import { useState, useEffect, FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { fetchQuiz, createQuiz, updateQuiz, createQuestion, updateQuestion, deleteQuestion, uploadImage } from '../api/quizzes';

interface OptionDraft { id?: string; label: string; imageUrl: string; isCorrect: boolean; order: number; }
interface QuestionDraft { id?: string; type: 'TEXT' | 'IMAGE'; choiceType: 'SINGLE' | 'MULTIPLE'; prompt: string; imageUrl: string; timeLimitSec: string; points: string; order: number; options: OptionDraft[]; }

const emptyOption = (order: number): OptionDraft => ({ label: '', imageUrl: '', isCorrect: false, order });
const emptyQuestion = (order: number): QuestionDraft => ({ type: 'TEXT', choiceType: 'SINGLE', prompt: '', imageUrl: '', timeLimitSec: '', points: '1000', order, options: [emptyOption(0), emptyOption(1), emptyOption(2), emptyOption(3)] });

export default function QuizEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = Boolean(id);

  const [title, setTitle] = useState(''); const [description, setDescription] = useState(''); const [timePerQuestion, setTimePerQuestion] = useState('15');
  const [questions, setQuestions] = useState<QuestionDraft[]>([emptyQuestion(0)]);
  const [saving, setSaving] = useState(false); const [loading, setLoading] = useState(isEditing); const [error, setError] = useState('');
  const [activeQ, setActiveQ] = useState(0);

  useEffect(() => {
    if (!id) return;
    fetchQuiz(id).then((q) => {
      setTitle(q.title); setDescription(q.description || ''); setTimePerQuestion(String(q.defaultTimePerQuestion));
      if (q.questions?.length) setQuestions(q.questions.map((qu) => ({ id: qu.id, type: qu.type, choiceType: qu.choiceType, prompt: qu.prompt, imageUrl: qu.imageUrl || '', timeLimitSec: qu.timeLimitSec ? String(qu.timeLimitSec) : '', points: String(qu.points), order: qu.order, options: qu.options.map((o) => ({ id: o.id, label: o.label || '', imageUrl: o.imageUrl || '', isCorrect: o.isCorrect, order: o.order })) })));
    }).catch(() => navigate('/')).finally(() => setLoading(false));
  }, [id]);

  const patchQ = (idx: number, patch: Partial<QuestionDraft>) => setQuestions((qs) => qs.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  const patchOpt = (qi: number, oi: number, patch: Partial<OptionDraft>) => setQuestions((qs) => qs.map((q, i) => (i === qi ? { ...q, options: q.options.map((o, j) => (j === oi ? { ...o, ...patch } : o)) } : q)));
  const addOption = (qi: number) => setQuestions((qs) => qs.map((q, i) => (i === qi ? { ...q, options: [...q.options, emptyOption(q.options.length)] } : q)));
  const removeOption = (qi: number, oi: number) => setQuestions((qs) => qs.map((q, i) => (i === qi ? { ...q, options: q.options.filter((_, j) => j !== oi) } : q)));
  const addQuestion = () => { setQuestions((qs) => [...qs, emptyQuestion(qs.length)]); setActiveQ(questions.length); };
  const removeQuestion = (idx: number) => { if (questions.length <= 1) return; setQuestions((qs) => qs.filter((_, i) => i !== idx)); if (activeQ >= questions.length - 1) setActiveQ(Math.max(0, questions.length - 2)); };

  const handleImg = async (file: File, target: 'q' | `o-${number}`, qi: number) => {
    try { const url = await uploadImage(file); if (target === 'q') patchQ(qi, { imageUrl: url }); else patchOpt(qi, parseInt(target.split('-')[1]), { imageUrl: url }); }
    catch { setError('Не удалось загрузить изображение'); }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault(); setError(''); if (!title.trim()) { setError('Укажите название квиза'); return; } setSaving(true);
    try {
      let quizId = id;
      if (!quizId) { const q = await createQuiz({ title: title.trim(), description: description.trim() || undefined, defaultTimePerQuestion: parseInt(timePerQuestion) || 15 }); quizId = q.id; }
      else { await updateQuiz(quizId, { title: title.trim(), description: description.trim() || undefined, defaultTimePerQuestion: parseInt(timePerQuestion) || 15 }); }
      const normalizedQuestions = questions.map((q, idx) => ({
        ...q,
        order: idx,
        options: q.options.map((o, optionIdx) => ({ ...o, order: optionIdx })),
      }));

      for (const qd of normalizedQuestions) {
        const options = qd.options.filter((o) => o.label.trim() || o.imageUrl);
        if (options.length < 2) {
          setError('У каждого вопроса должно быть минимум 2 варианта ответа');
          setSaving(false);
          return;
        }
        const correctCount = options.filter((o) => o.isCorrect).length;
        if (correctCount === 0 || (qd.choiceType === 'SINGLE' && correctCount !== 1)) {
          setError(qd.choiceType === 'SINGLE' ? 'Для одиночного выбора нужен ровно 1 правильный ответ' : 'Нужен минимум 1 правильный ответ');
          setSaving(false);
          return;
        }
      }

      const existingQuestionIds = new Set(normalizedQuestions.map((q) => q.id).filter(Boolean) as string[]);
      if (isEditing && id) {
        const existingQuiz = await fetchQuiz(id);
        const removedQuestionIds = (existingQuiz.questions || [])
          .map((q) => q.id)
          .filter((questionId) => !existingQuestionIds.has(questionId));
        for (const questionId of removedQuestionIds) {
          await deleteQuestion(questionId);
        }
      }

      for (const qd of normalizedQuestions) {
        if (!qd.prompt.trim() && !qd.imageUrl) continue;
        const payload = {
          type: qd.type,
          choiceType: qd.choiceType,
          prompt: qd.prompt.trim() || '(изображение)',
          imageUrl: qd.imageUrl || undefined,
          timeLimitSec: qd.timeLimitSec ? parseInt(qd.timeLimitSec) : undefined,
          points: parseInt(qd.points) || 1000,
          order: qd.order,
          options: qd.options
            .filter((o) => o.label.trim() || o.imageUrl)
            .map((o) => ({
              id: o.id,
              label: o.label.trim() || undefined,
              imageUrl: o.imageUrl || undefined,
              isCorrect: o.isCorrect,
              order: o.order,
            })),
        };
        if (qd.id) await updateQuestion(qd.id, payload); else await createQuestion(quizId!, payload);
      }
      navigate('/');
    } catch (err: any) { setError(err.response?.data?.error || 'Ошибка сохранения'); } finally { setSaving(false); }
  };

  if (loading) return <div className="flex justify-center items-center min-h-screen"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  const cur = questions[activeQ];

  return (
    <div className="min-h-screen">
      <header className="bg-white border-b border-border-c sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <button onClick={() => navigate('/')} className="flex items-center gap-2 text-text-secondary hover:text-text transition-colors"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg><span className="hidden sm:inline">К квизам</span></button>
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/')} className="px-4 py-2 text-sm font-medium text-text-secondary hover:text-text transition-colors">Отмена</button>
            <button onClick={handleSave} disabled={saving} className="bg-primary hover:bg-primary-hover text-white font-semibold py-2 px-5 rounded-lg transition-colors disabled:opacity-50 text-sm">{saving ? 'Сохранение...' : 'Сохранить'}</button>
          </div>
        </div>
      </header>
      {error && <div className="max-w-6xl mx-auto px-6 mt-4"><div className="bg-error/10 text-error text-sm px-4 py-3 rounded-lg">{error}</div></div>}
      
      <div className="max-w-6xl mx-auto px-6 py-8 flex gap-8 flex-col lg:flex-row">
        <div className="w-full lg:w-72 shrink-0">
          <div className="lg:sticky lg:top-24">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-text text-sm uppercase tracking-wide">Вопросы</h3>
              <button onClick={addQuestion} className="p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors" title="Добавить"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg></button>
            </div>
            <div className="space-y-2 max-h-[40vh] lg:max-h-[calc(100vh-12rem)] overflow-y-auto pr-1">
              {questions.map((q, idx) => (
                <div key={idx} onClick={() => setActiveQ(idx)} className={`p-3 rounded-xl cursor-pointer transition-all border ${activeQ === idx ? 'bg-primary/10 border-primary/30 text-primary' : 'bg-white border-border-c hover:border-primary/20 text-text'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium truncate">{q.prompt.trim() || `Вопрос ${idx + 1}`}</span>
                    {questions.length > 1 && <button onClick={(e) => { e.stopPropagation(); removeQuestion(idx); }} className="p-1 hover:text-error hover:bg-error/10 rounded transition-colors opacity-50 hover:opacity-100 shrink-0"><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>}
                  </div>
                  <div className="flex items-center gap-2 mt-1.5 text-xs opacity-60"><span>{q.choiceType === 'SINGLE' ? 'Один' : 'Несколько'}</span><span>·</span><span>{q.options.filter((o) => o.isCorrect).length} верн.</span></div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <form onSubmit={handleSave}>
            <section className="bg-white rounded-2xl border border-border-c p-6 mb-6">
              <h2 className="font-bold text-text text-lg mb-4">{isEditing ? 'Редактирование квиза' : 'Новый квиз'}</h2>
              <div className="space-y-4">
                <div><label className="block text-sm font-medium text-text mb-1.5">Название</label><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-border-c bg-bg text-text placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors" placeholder="Мой крутой квиз" /></div>
                <div><label className="block text-sm font-medium text-text mb-1.5">Описание (необязательно)</label><textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="w-full px-4 py-2.5 rounded-lg border border-border-c bg-bg text-text placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors resize-none" placeholder="О чём этот квиз?" /></div>
                <div className="w-48"><label className="block text-sm font-medium text-text mb-1.5">Время на вопрос (сек)</label><input type="number" min={5} max={120} value={timePerQuestion} onChange={(e) => setTimePerQuestion(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-border-c bg-bg text-text focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors" /></div>
              </div>
            </section>

            {cur && (
              <section className="bg-white rounded-2xl border border-border-c p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-bold text-text">Вопрос {activeQ + 1}</h3>
                  <div className="flex items-center gap-2">
                    <select value={cur.type} onChange={(e) => patchQ(activeQ, { type: e.target.value as 'TEXT' | 'IMAGE' })} className="px-3 py-1.5 rounded-lg border border-border-c bg-bg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"><option value="TEXT">Текст</option><option value="IMAGE">Изображение</option></select>
                    <select value={cur.choiceType} onChange={(e) => patchQ(activeQ, { choiceType: e.target.value as 'SINGLE' | 'MULTIPLE' })} className="px-3 py-1.5 rounded-lg border border-border-c bg-bg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"><option value="SINGLE">Один ответ</option><option value="MULTIPLE">Несколько</option></select>
                  </div>
                </div>
                
                {cur.type === 'TEXT' ? (
                  <div><label className="block text-sm font-medium text-text mb-1.5">Текст вопроса</label><textarea value={cur.prompt} onChange={(e) => patchQ(activeQ, { prompt: e.target.value })} rows={3} className="w-full px-4 py-2.5 rounded-lg border border-border-c bg-bg text-text placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors resize-none" placeholder="Введите вопрос..." /></div>
                ) : (
                  <div>
                    <label className="block text-sm font-medium text-text mb-1.5">Изображение вопроса</label>
                    {cur.imageUrl ? (
                      <div className="relative inline-block"><img src={cur.imageUrl} alt="" className="max-h-48 rounded-lg border border-border-c" /><button type="button" onClick={() => patchQ(activeQ, { imageUrl: '' })} className="absolute -top-2 -right-2 w-6 h-6 bg-error text-white rounded-full text-xs flex items-center justify-center hover:bg-red-600">✕</button></div>
                    ) : (
                      <label className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-border-c rounded-lg cursor-pointer hover:border-primary/40 transition-colors">
                        <svg className="w-8 h-8 text-text-secondary/40 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                        <span className="text-sm text-text-secondary">Нажмите для загрузки</span>
                        <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleImg(f, 'q', activeQ); }} />
                      </label>
                    )}
                    <input type="text" value={cur.prompt} onChange={(e) => patchQ(activeQ, { prompt: e.target.value })} className="w-full mt-2 px-4 py-2.5 rounded-lg border border-border-c bg-bg text-text placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors" placeholder="Подпись к изображению (необязательно)" />
                  </div>
                )}

                <div className="flex gap-4 flex-wrap">
                  <div className="w-48"><label className="block text-sm font-medium text-text mb-1.5">Время (сек)</label><input type="number" min={5} max={120} value={cur.timeLimitSec} onChange={(e) => patchQ(activeQ, { timeLimitSec: e.target.value })} className="w-full px-4 py-2.5 rounded-lg border border-border-c bg-bg text-text focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors" placeholder={timePerQuestion} /></div>
                  <div className="w-48"><label className="block text-sm font-medium text-text mb-1.5">Баллы</label><input type="number" min={100} max={10000} step={100} value={cur.points} onChange={(e) => patchQ(activeQ, { points: e.target.value })} className="w-full px-4 py-2.5 rounded-lg border border-border-c bg-bg text-text focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors" /></div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-3"><label className="block text-sm font-medium text-text">Варианты ответа</label><button type="button" onClick={() => addOption(activeQ)} className="text-sm text-primary hover:underline">+ Добавить</button></div>
                  <div className="space-y-2">
                    {cur.options.map((opt, oi) => (
                      <div key={oi} className="flex items-center gap-2 sm:gap-3 p-3 rounded-lg border border-border-c bg-bg/50">
                        <button type="button" onClick={() => { if (cur.choiceType === 'SINGLE') patchQ(activeQ, { options: cur.options.map((o, i) => ({ ...o, isCorrect: i === oi })) }); else patchOpt(activeQ, oi, { isCorrect: !opt.isCorrect }); }} className={`w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${opt.isCorrect ? 'bg-success border-success text-white' : 'border-border-c hover:border-success/50'}`} title={opt.isCorrect ? 'Правильный' : 'Отметить как правильный'}>
                          {opt.isCorrect && <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                        </button>
                        <input type="text" value={opt.label} onChange={(e) => patchOpt(activeQ, oi, { label: e.target.value })} className="flex-1 min-w-0 px-3 py-1.5 rounded border border-border-c bg-white text-text text-sm placeholder:text-text-secondary/40 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors" placeholder={`Вариант ${oi + 1}`} />
                        <label className="p-1.5 rounded hover:bg-border-c/50 cursor-pointer transition-colors shrink-0" title="Загрузить изображение">
                          <svg className="w-4 h-4 text-text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleImg(f, `o-${oi}`, activeQ); }} />
                        </label>
                        {opt.imageUrl && <img src={opt.imageUrl} alt="" className="w-8 h-8 rounded object-cover border border-border-c shrink-0" />}
                        {cur.options.length > 2 && <button type="button" onClick={() => removeOption(activeQ, oi)} className="p-1.5 rounded hover:text-error hover:bg-error/10 transition-colors text-text-secondary/40 shrink-0"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>}
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-text-secondary mt-2">{cur.choiceType === 'SINGLE' ? 'Нажмите на квадрат слева, чтобы выбрать правильный ответ' : 'Можно выбрать несколько правильных ответов'}</p>
                </div>
              </section>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
