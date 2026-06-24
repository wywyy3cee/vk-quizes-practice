import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email('Некорректный email'),
  password: z.string().min(6, 'Пароль минимум 6 символов'),
  displayName: z.string().min(2, 'Имя минимум 2 символа').max(50),
});

export const loginSchema = z.object({
  email: z.string().email('Некорректный email'),
  password: z.string().min(1, 'Введите пароль'),
});

export const createQuizSchema = z.object({
  title: z.string().min(1, 'Название обязательно').max(200),
  description: z.string().max(1000).optional(),
  defaultTimePerQuestion: z.number().int().min(5).max(120).default(15),
});

export const updateQuizSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(1000).optional(),
  defaultTimePerQuestion: z.number().int().min(5).max(120).optional(),
});

export const createQuestionSchema = z.object({
  type: z.enum(['TEXT', 'IMAGE']),
  choiceType: z.enum(['SINGLE', 'MULTIPLE']),
  prompt: z.string().min(1, 'Текст вопроса обязателен'),
  imageUrl: z.string().max(500).optional(),
  timeLimitSec: z.number().int().min(5).max(120).optional(),
  points: z.number().int().min(100).max(10000).default(1000),
  order: z.number().int().min(0).default(0),
  options: z.array(
    z.object({
      label: z.string().optional(),
      imageUrl: z.string().max(500).optional(),
      isCorrect: z.boolean(),
      order: z.number().int().min(0).default(0),
    })
  ).min(2, 'Минимум 2 варианта ответа'),
}).superRefine((data, ctx) => {
  const correctCount = data.options.filter((o) => o.isCorrect).length;
  if (correctCount === 0) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Нужен минимум один правильный ответ', path: ['options'] });
  }
  if (data.choiceType === 'SINGLE' && correctCount !== 1) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Для SINGLE нужен ровно один правильный ответ', path: ['options'] });
  }
});

export const updateQuestionSchema = z.object({
  prompt: z.string().min(1).optional(),
  type: z.enum(['TEXT', 'IMAGE']).optional(),
  choiceType: z.enum(['SINGLE', 'MULTIPLE']).optional(),
  imageUrl: z.string().max(500).optional(),
  timeLimitSec: z.number().int().min(5).max(120).optional(),
  points: z.number().int().min(100).max(10000).optional(),
  order: z.number().int().min(0).optional(),
  options: z.array(
    z.object({
      id: z.string().optional(),
      label: z.string().optional(),
      imageUrl: z.string().max(500).optional(),
      isCorrect: z.boolean(),
      order: z.number().int().min(0).default(0),
    }),
  ).min(2, 'Минимум 2 варианта ответа').optional(),
}).superRefine((data, ctx) => {
  if (!data.options) return;
  const choiceType = data.choiceType ?? 'SINGLE';
  const correctCount = data.options.filter((o) => o.isCorrect).length;
  if (correctCount === 0) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Нужен минимум один правильный ответ', path: ['options'] });
  }
  if (choiceType === 'SINGLE' && correctCount !== 1) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Для SINGLE нужен ровно один правильный ответ', path: ['options'] });
  }
});
