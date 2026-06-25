import { Router, Response } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/quizzes', async (req: AuthRequest, res: Response) => {
  const quizzes = await prisma.quiz.findMany({
    where: { ownerId: req.userId },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { sessions: true } } },
  });
  res.json(quizzes);
});

router.get('/participations', async (req: AuthRequest, res: Response) => {
  const participations = await prisma.participant.findMany({
    where: { userId: req.userId },
    orderBy: { joinedAt: 'desc' },
    include: {
      session: {
        include: { quiz: { select: { title: true } } }
      },
      responses: {
        select: { pointsAwarded: true }
      }
    }
  });

  const result = participations.map(p => {
    const totalScore = p.responses.reduce((sum, r) => sum + r.pointsAwarded, 0);
    return {
      id: p.id,
      nickname: p.nickname,
      quizTitle: p.session.quiz.title,
      roomCode: p.session.roomCode,
      status: p.session.status,
      playedAt: p.joinedAt,
      score: totalScore
    };
  });

  res.json(result);
});

export default router;
