import { Router, Response } from 'express';
import { prisma } from '../index';
import { AuthRequest } from '../middleware/auth';
import { createQuizSchema, updateQuizSchema, createQuestionSchema, updateQuestionSchema } from '../validation/schemas';
import { removeLiveSession } from '../lib/liveSessions';

const router = Router();

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const quizzes = await prisma.quiz.findMany({
      where: { ownerId: req.userId },
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { sessions: true } } },
    });
    res.json(quizzes);
  } catch (err) {
    res.status(500).json({ error: 'Не удалось загрузить квизы' });
  }
});

router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createQuizSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.errors[0].message }); return; }
    const quiz = await prisma.quiz.create({ data: { ownerId: req.userId!, ...parsed.data } });
    res.status(201).json(quiz);
  } catch (err) {
    res.status(500).json({ error: 'Не удалось создать квиз' });
  }
});

router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const quiz = await prisma.quiz.findFirst({
      where: { id: req.params.id, ownerId: req.userId },
      include: { questions: { orderBy: { order: 'asc' }, include: { options: { orderBy: { order: 'asc' } } } } },
    });
    if (!quiz) { res.status(404).json({ error: 'Квиз не найден' }); return; }
    res.json(quiz);
  } catch (err) {
    res.status(500).json({ error: 'Не удалось загрузить квиз' });
  }
});

router.patch('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const quiz = await prisma.quiz.findFirst({ where: { id: req.params.id, ownerId: req.userId } });
    if (!quiz) { res.status(404).json({ error: 'Квиз не найден' }); return; }
    const parsed = updateQuizSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.errors[0].message }); return; }
    res.json(await prisma.quiz.update({ where: { id: quiz.id }, data: parsed.data }));
  } catch (err) {
    res.status(500).json({ error: 'Не удалось обновить квиз' });
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const quiz = await prisma.quiz.findFirst({ where: { id: req.params.id, ownerId: req.userId } });
    if (!quiz) { res.status(404).json({ error: 'Квиз не найден' }); return; }

    const sessions = await prisma.quizSession.findMany({
      where: { quizId: quiz.id },
      select: { id: true },
    });
    const sessionIds = sessions.map((s) => s.id);

    sessionIds.forEach((sessionId) => removeLiveSession(sessionId));

    await prisma.$transaction(async (tx) => {
      if (sessionIds.length > 0) {
        await tx.response.deleteMany({ where: { sessionId: { in: sessionIds } } });
        await tx.participant.deleteMany({ where: { sessionId: { in: sessionIds } } });
        await tx.quizSession.deleteMany({ where: { id: { in: sessionIds } } });
      }
      await tx.quiz.delete({ where: { id: quiz.id } });
    });

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Не удалось удалить квиз' });
  }
});

router.post('/:id/questions', async (req: AuthRequest, res: Response) => {
  try {
    const quiz = await prisma.quiz.findFirst({ where: { id: req.params.id, ownerId: req.userId } });
    if (!quiz) { res.status(404).json({ error: 'Квиз не найден' }); return; }
    const parsed = createQuestionSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.errors[0].message }); return; }
    const { options, ...questionData } = parsed.data;
    const question = await prisma.question.create({
      data: {
        quizId: quiz.id, ...questionData,
        options: { create: options.map((opt) => ({ label: opt.label || null, imageUrl: opt.imageUrl || null, isCorrect: opt.isCorrect, order: opt.order })) },
      },
      include: { options: { orderBy: { order: 'asc' } } },
    });
    res.status(201).json(question);
  } catch (err) {
    res.status(500).json({ error: 'Не удалось создать вопрос' });
  }
});

router.patch('/questions/:questionId', async (req: AuthRequest, res: Response) => {
  try {
    const question = await prisma.question.findFirst({ where: { id: req.params.questionId }, include: { quiz: true, options: true } });
    if (!question || question.quiz.ownerId !== req.userId) { res.status(404).json({ error: 'Вопрос не найден' }); return; }
    const parsed = updateQuestionSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.errors[0].message }); return; }

    const { options, ...questionData } = parsed.data;
    const updatedQuestion = await prisma.$transaction(async (tx) => {
      const updated = await tx.question.update({ where: { id: question.id }, data: questionData });

      if (options) {
        const incomingIds = new Set(options.map((opt) => opt.id).filter(Boolean) as string[]);
        const existingOptionIds = question.options.map((opt) => opt.id);
        const optionIdsToDelete = existingOptionIds.filter((id) => !incomingIds.has(id));
        if (optionIdsToDelete.length > 0) {
          await tx.answerOption.deleteMany({ where: { id: { in: optionIdsToDelete } } });
        }

        for (const opt of options) {
          if (opt.id && existingOptionIds.includes(opt.id)) {
            await tx.answerOption.update({
              where: { id: opt.id },
              data: { label: opt.label || null, imageUrl: opt.imageUrl || null, isCorrect: opt.isCorrect, order: opt.order },
            });
          } else {
            await tx.answerOption.create({
              data: {
                questionId: question.id,
                label: opt.label || null,
                imageUrl: opt.imageUrl || null,
                isCorrect: opt.isCorrect,
                order: opt.order,
              },
            });
          }
        }
      }

      return updated;
    });

    res.json(await prisma.question.findUnique({ where: { id: updatedQuestion.id }, include: { options: { orderBy: { order: 'asc' } } } }));
  } catch (err) {
    res.status(500).json({ error: 'Не удалось обновить вопрос' });
  }
});

router.delete('/questions/:questionId', async (req: AuthRequest, res: Response) => {
  try {
    const question = await prisma.question.findFirst({ where: { id: req.params.questionId }, include: { quiz: true } });
    if (!question || question.quiz.ownerId !== req.userId) { res.status(404).json({ error: 'Вопрос не найден' }); return; }
    await prisma.question.delete({ where: { id: question.id } });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Не удалось удалить вопрос' });
  }
});

export default router;
