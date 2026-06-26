import { Question, AnswerOption } from '@prisma/client';

export interface LiveParticipant {
  socketId: string;
  userId: string;
  participantId: string;
  nickname: string;
  score: number;
  currentQuestionAnswered: boolean;
}

export interface LiveSession {
  sessionId: string;
  roomCode: string;
  hostId: string;
  quizId: string;
  defaultTimePerQuestion: number;
  questions: (Question & { options: AnswerOption[] })[];
  status: 'LOBBY' | 'ACTIVE' | 'FINISHED';
  currentQuestionIdx: number;
  participants: Map<string, LiveParticipant>; // key: socketId
  serverStartedAt: number | null;
  durationMs: number | null;
  activeTimeout: NodeJS.Timeout | null;
  finishTimeout: NodeJS.Timeout | null;
  finishing: boolean;
  answeredByQuestion: Map<string, Set<string>>; // key: questionId, value: participantIds
}

// Глобальная Map для хранения активных сессий
export const liveSessions = new Map<string, LiveSession>();

export function getLiveSession(sessionId: string): LiveSession | undefined {
  return liveSessions.get(sessionId);
}

export function getLiveSessionByCode(roomCode: string): LiveSession | undefined {
  for (const s of liveSessions.values()) {
    if (s.roomCode === roomCode) return s;
  }
  return undefined;
}

export function addLiveSession(session: LiveSession) {
  liveSessions.set(session.sessionId, session);
}

export function removeLiveSession(sessionId: string) {
  const session = liveSessions.get(sessionId);
  if (session?.activeTimeout) {
    clearTimeout(session.activeTimeout);
  }
  if (session?.finishTimeout) {
    clearTimeout(session.finishTimeout);
  }
  liveSessions.delete(sessionId);
}
