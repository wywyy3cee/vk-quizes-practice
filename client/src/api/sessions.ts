import { api } from './client';

export interface SessionInfo {
  id: string;
  roomCode: string;
  status: string;
  quizTitle?: string;
  participantCount?: number;
}

export const createSession = (quizId: string) =>
  api.post<SessionInfo>('/sessions', { quizId }).then((r) => r.data);

export const getSessionByCode = (roomCode: string) =>
  // Используем публичный эндпоинт
  api.get<SessionInfo>(`/public/sessions/by-code/${roomCode}`).then((r) => r.data);

export const getSessionResults = (sessionId: string) =>
  api.get(`/sessions/${sessionId}/results`).then((r) => r.data);
