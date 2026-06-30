import { api } from './client';

export interface Participation {
  id: string;
  nickname: string;
  quizTitle: string;
  roomCode: string;
  status: string;
  playedAt: string;
  score: number;
}

export const fetchMyParticipations = () =>
  api.get<Participation[]>('/me/participations').then((r) => r.data);
