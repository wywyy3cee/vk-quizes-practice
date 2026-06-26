import { Router, Response } from 'express';
import crypto from 'crypto';
import { prisma } from '../index';
import { AuthRequest } from '../middleware/auth';
import { addLiveSession, getLiveSessionByCode } from '../lib/liveSessions';
import { z } from 'zod';

const router = Router();

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return code;
}

// Создать сессию (комната)
router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const parsed = z.object({ quizId: z.string() }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: 'Укажите quizId' }); return; }

    const quiz = await prisma.quiz.findFirst({
      where: { id: parsed.data.quizId, ownerId: req.userId },
      include: { questions: { include: { options: true }, orderBy: { order: 'asc' } } },
    });

    if (!quiz) { res.status(404).json({ error: 'Квиз не найден' }); return; }
    if (quiz.questions.length === 0) { res.status(400).json({ error: 'Нельзя запустить квиз без вопросов' }); return; }

    let roomCode = generateRoomCode();
    while (getLiveSessionByCode(roomCode) || await prisma.quizSession.findUnique({ where: { roomCode } })) {
      roomCode = generateRoomCode();
    }

    const session = await prisma.quizSession.create({
      data: {
        quizId: quiz.id,
        hostId: req.userId!,
        roomCode,
        status: 'LOBBY',
      },
    });

    // Добавляем в in-memory
    addLiveSession({
      sessionId: session.id,
      roomCode,
      hostId: req.userId!,
      quizId: quiz.id,
      defaultTimePerQuestion: quiz.defaultTimePerQuestion,
      questions: quiz.questions,
      status: 'LOBBY',
      currentQuestionIdx: -1,
      participants: new Map(),
      serverStartedAt: null,
      durationMs: null,
      activeTimeout: null,
      finishTimeout: null,
      finishing: false,
      answeredByQuestion: new Map(),
    });

    res.status(201).json(session);
  } catch (err) {
    res.status(500).json({ error: 'Не удалось создать сессию' });
  }
});

// Публичная информация по коду (для экрана входа)
router.get('/by-code/:roomCode', async (req: AuthRequest, res: Response) => {
  try {
    const session = await prisma.quizSession.findUnique({
      where: { roomCode: req.params.roomCode.toUpperCase() },
      include: { quiz: { select: { title: true } } },
    });

    if (!session || session.status === 'FINISHED') {
      res.status(404).json({ error: 'Комната не найдена или завершена' });
      return;
    }

    const live = getLiveSessionByCode(req.params.roomCode.toUpperCase());
    res.json({
      id: session.id,
      roomCode: session.roomCode,
      status: session.status,
      quizTitle: session.quiz.title,
      participantCount: live ? live.participants.size : 0,
    });
  } catch (err) {
    res.status(500).json({ error: 'Не удалось получить информацию о комнате' });
  }
});

// Результаты сессии
router.get('/:id/results', async (req: AuthRequest, res: Response) => {
  try {
    const session = await prisma.quizSession.findUnique({ where: { id: req.params.id } });
    if (!session) { res.status(404).json({ error: 'Сессия не найдена' }); return; }

    const results = await prisma.response.groupBy({
      by: ['participantId'],
      where: { sessionId: session.id },
      _sum: { pointsAwarded: true },
      orderBy: { _sum: { pointsAwarded: 'desc' } },
    });

    const participants = await prisma.participant.findMany({
      where: { sessionId: session.id },
    });

    const leaderboard = results.map((r, idx) => {
      const p = participants.find((participant) => participant.id === r.participantId);
      return {
        rank: idx + 1,
        nickname: p?.nickname || 'Аноним',
        score: r._sum.pointsAwarded || 0,
      };
    });

    res.json(leaderboard);
  } catch (err) {
    res.status(500).json({ error: 'Не удалось получить результаты сессии' });
  }
});

export default router;
