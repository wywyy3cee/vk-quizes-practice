import { api } from './client';

export interface AnswerOption { id: string; label: string | null; imageUrl: string | null; isCorrect: boolean; order: number; }
export interface Question { id: string; quizId: string; type: 'TEXT' | 'IMAGE'; choiceType: 'SINGLE' | 'MULTIPLE'; prompt: string; imageUrl: string | null; timeLimitSec: number | null; points: number; order: number; options: AnswerOption[]; }
export interface Quiz { id: string; ownerId: string; title: string; description: string | null; defaultTimePerQuestion: number; createdAt: string; questions?: Question[]; _count?: { sessions: number }; }

export const fetchMyQuizzes = () => api.get<Quiz[]>('/quizzes').then((r) => r.data);
export const fetchQuiz = (id: string) => api.get<Quiz>(`/quizzes/${id}`).then((r) => r.data);
export const createQuiz = (data: { title: string; description?: string; defaultTimePerQuestion?: number }) => api.post<Quiz>('/quizzes', data).then((r) => r.data);
export const updateQuiz = (id: string, data: Partial<Pick<Quiz, 'title' | 'description' | 'defaultTimePerQuestion'>>) => api.patch<Quiz>(`/quizzes/${id}`, data).then((r) => r.data);
export const deleteQuiz = (id: string) => api.delete(`/quizzes/${id}`).then((r) => r.data);

export const createQuestion = (quizId: string, data: { type: 'TEXT' | 'IMAGE'; choiceType: 'SINGLE' | 'MULTIPLE'; prompt: string; imageUrl?: string; timeLimitSec?: number; points?: number; order: number; options: { label?: string; imageUrl?: string; isCorrect: boolean; order: number }[] }) => api.post<Question>(`/quizzes/${quizId}/questions`, data).then((r) => r.data);
export const updateQuestion = (questionId: string, data: Partial<Pick<Question, 'prompt' | 'type' | 'choiceType' | 'imageUrl' | 'timeLimitSec' | 'points' | 'order'>> & { options?: { id?: string; label?: string; imageUrl?: string; isCorrect: boolean; order: number }[] }) => api.patch<Question>(`/quizzes/questions/${questionId}`, data).then((r) => r.data);
export const deleteQuestion = (questionId: string) => api.delete(`/quizzes/questions/${questionId}`).then((r) => r.data);

export const uploadImage = (file: File) => {
  const form = new FormData(); form.append('image', file);
  return api.post<{ url: string }>('/uploads/image', form, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data.url);
};
