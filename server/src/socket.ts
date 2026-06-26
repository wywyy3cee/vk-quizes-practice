import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { prisma } from './index';
import { liveSessions, getLiveSessionByCode, LiveSession, removeLiveSession } from './lib/liveSessions';
import { calculateScore } from './lib/scoring';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-change-me';

export function initSocket(io: Server) {
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) return next(new Error('Auth required'));
    try {
      const payload = jwt.verify(token, JWT_SECRET) as { userId: string };
      socket.data.userId = payload.userId;
      next();
    } catch (err) { next(new Error('Invalid token')); }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId;
    console.log('[SERVER] Юзер подключился:', userId);

    socket.on('room:join', async ({ roomCode, nickname }: { roomCode: string, nickname?: string }) => {
      try {
        const session = getLiveSessionByCode(roomCode.toUpperCase());
        if (!session) return socket.emit('error', { message: 'Комната не найдена' });

        let participant = await prisma.participant.findFirst({ where: { sessionId: session.sessionId, userId } });
        if (!participant) {
          const user = await prisma.user.findUnique({ where: { id: userId } });
          participant = await prisma.participant.create({ data: { sessionId: session.sessionId, userId, nickname: nickname || user?.displayName || 'Аноним' } });
        }

        socket.join(session.sessionId);
        socket.data.sessionId = session.sessionId;
        socket.data.participantId = participant.id;

        const existingP = Array.from(session.participants.values()).find((p) => p.participantId === participant.id);
        if (existingP) {
          session.participants.delete(existingP.socketId);
        }

        const currentQuestion = session.questions[session.currentQuestionIdx];
        const answeredSet = currentQuestion ? session.answeredByQuestion.get(currentQuestion.id) : undefined;

        const liveP = {
          socketId: socket.id, userId, participantId: participant.id, nickname: participant.nickname,
          score: existingP ? existingP.score : 0,
          currentQuestionAnswered: Boolean(answeredSet?.has(participant.id)),
        };
        session.participants.set(socket.id, liveP);

        socket.emit('room:joined', { participant, session: { id: session.sessionId, status: session.status, roomCode: session.roomCode } });

        const uniqueParticipants = Array.from(new Map(
          Array.from(session.participants.values()).map((p) => [p.participantId, { id: p.participantId, nickname: p.nickname }]),
        ).values());
        io.to(session.sessionId).emit('room:participant_list', { participants: uniqueParticipants });

        if (session.status === 'ACTIVE' && session.serverStartedAt && session.durationMs) {
          const elapsed = Date.now() - session.serverStartedAt;
          if (elapsed < session.durationMs) {
            const q = session.questions[session.currentQuestionIdx];
            socket.emit('quiz:question_started', {
              questionId: q.id, questionIndex: session.currentQuestionIdx, totalQuestions: session.questions.length,
              prompt: q.prompt, type: q.type, choiceType: q.choiceType, imageUrl: q.imageUrl,
              options: q.options.map((o) => ({ id: o.id, label: o.label, imageUrl: o.imageUrl })),
              serverStartedAt: session.serverStartedAt, durationMs: session.durationMs,
            });
          }
        }
      } catch (err) {
        console.error('[socket room:join] error', err);
        socket.emit('error', { message: 'Не удалось войти в комнату' });
      }
    });

    socket.on('host:next_question', async ({ sessionId }: { sessionId: string }) => {
      try {
        const session = liveSessions.get(sessionId);
        if (!session || session.hostId !== userId || session.finishing) return;

        if (session.status === 'LOBBY') {
          session.status = 'ACTIVE';
          await prisma.quizSession.update({ where: { id: sessionId }, data: { status: 'ACTIVE' } });
        }

        if (session.status !== 'ACTIVE') return;

        session.currentQuestionIdx++;
        if (session.currentQuestionIdx >= session.questions.length) { await finishSession(io, session); return; }

        const q = session.questions[session.currentQuestionIdx];

        const durationMs = (q.timeLimitSec || session.defaultTimePerQuestion) * 1000;
        session.participants.forEach((p) => {
          p.currentQuestionAnswered = false;
        });
        session.serverStartedAt = Date.now();
        session.durationMs = durationMs;
        session.answeredByQuestion.set(q.id, new Set());

        io.to(session.sessionId).emit('quiz:question_started', {
          questionId: q.id, questionIndex: session.currentQuestionIdx, totalQuestions: session.questions.length,
          prompt: q.prompt, type: q.type, choiceType: q.choiceType, imageUrl: q.imageUrl,
          options: q.options.map((o) => ({ id: o.id, label: o.label, imageUrl: o.imageUrl })),
          serverStartedAt: session.serverStartedAt, durationMs: durationMs,
        });

        if (session.activeTimeout) clearTimeout(session.activeTimeout);
        session.activeTimeout = setTimeout(() => {
          void endQuestion(io, session);
        }, durationMs);
      } catch (err) {
        console.error('[socket host:next_question] error', err);
      }
    });

    socket.on('participant:submit_answer', async (data: { sessionId: string, questionId: string, selectedOptionIds: string[] }) => {
      try {
        const session = liveSessions.get(data.sessionId);
        if (!session || session.status !== 'ACTIVE') return;
        const p = session.participants.get(socket.id);
        if (!p || p.currentQuestionAnswered || !session.serverStartedAt || !session.durationMs) return;

        const q = session.questions[session.currentQuestionIdx];
        if (!q || q.id !== data.questionId) return;

        const answeredSet = session.answeredByQuestion.get(q.id) ?? new Set<string>();
        session.answeredByQuestion.set(q.id, answeredSet);
        if (answeredSet.has(p.participantId)) {
          p.currentQuestionAnswered = true;
          return;
        }

        const selectedUniqueIds = Array.from(new Set(data.selectedOptionIds));
        if (selectedUniqueIds.length === 0) return;

        const responseTimeMs = Date.now() - session.serverStartedAt;
        if (responseTimeMs > session.durationMs) return;

        p.currentQuestionAnswered = true;
        answeredSet.add(p.participantId);

        const correctIds = q.options.filter((o) => o.isCorrect).map((o) => o.id);
        const isCorrect = q.choiceType === 'SINGLE'
          ? correctIds.length === 1 && selectedUniqueIds.length === 1 && correctIds[0] === selectedUniqueIds[0]
          : selectedUniqueIds.length === correctIds.length && selectedUniqueIds.every((id) => correctIds.includes(id));
        const points = isCorrect ? calculateScore(q.points, responseTimeMs, session.durationMs) : 0;
        p.score += points;

        await prisma.response.create({ data: { sessionId: session.sessionId, participantId: p.participantId, questionId: data.questionId, selectedOptionIds: JSON.stringify(selectedUniqueIds), isCorrect, pointsAwarded: points, responseTimeMs, answeredAt: new Date() } });

        if (Array.from(session.participants.values()).every((participant) => participant.currentQuestionAnswered)) {
          if (session.activeTimeout) clearTimeout(session.activeTimeout);
          await endQuestion(io, session);
        }
      } catch (err) {
        console.error('[socket participant:submit_answer] error', err);
      }
    });

    socket.on('disconnect', () => {
      const sessionId = socket.data.sessionId;
      if (sessionId) {
        const session = liveSessions.get(sessionId);
        if (session) session.participants.delete(socket.id);
      }
    });
  });
}

async function endQuestion(io: Server, session: LiveSession) {
  if (session.finishing || session.status !== 'ACTIVE') return;
  if (session.activeTimeout) { clearTimeout(session.activeTimeout); session.activeTimeout = null; }
  session.serverStartedAt = null; 
  session.durationMs = null;
  
  const q = session.questions[session.currentQuestionIdx];
  if (!q) return;
  
  const correctIds = q.options.filter((o) => o.isCorrect).map((o) => o.id);
  const leaderboard = Array.from(session.participants.values()).map((p) => ({ id: p.participantId, nickname: p.nickname, score: p.score })).sort((a, b) => b.score - a.score);
  
  io.to(session.sessionId).emit('quiz:question_ended', { correctOptionIds: correctIds, leaderboard });
  
  if (session.currentQuestionIdx >= session.questions.length - 1) {
    if (session.finishTimeout) clearTimeout(session.finishTimeout);
    session.finishTimeout = setTimeout(() => {
      void finishSession(io, session);
    }, 3000);
  }
}

async function finishSession(io: Server, session: LiveSession) {
  if (session.finishing || session.status === 'FINISHED') return;
  session.finishing = true;
  session.status = 'FINISHED';
  if (session.activeTimeout) clearTimeout(session.activeTimeout);
  if (session.finishTimeout) clearTimeout(session.finishTimeout);
  session.activeTimeout = null;
  session.finishTimeout = null;
  await prisma.quizSession.update({ where: { id: session.sessionId }, data: { status: 'FINISHED' } });
  const leaderboard = Array.from(session.participants.values()).map((p) => ({ id: p.participantId, nickname: p.nickname, score: p.score })).sort((a, b) => b.score - a.score);
  io.to(session.sessionId).emit('quiz:finished', { finalLeaderboard: leaderboard });
  removeLiveSession(session.sessionId);
}
