import { Router, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../index';
import { AuthRequest } from '../middleware/auth';
import { registerSchema, loginSchema } from '../validation/schemas';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-change-me';

router.post('/register', async (req: AuthRequest, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.errors[0].message }); return; }
  const { email, password, displayName } = parsed.data;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) { res.status(400).json({ error: 'Пользователь с таким email уже существует' }); return; }
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({ data: { email, passwordHash, displayName } });
  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ token, user: { id: user.id, email: user.email, displayName: user.displayName } });
});

router.post('/login', async (req: AuthRequest, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.errors[0].message }); return; }
  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) { res.status(400).json({ error: 'Неверный email или пароль' }); return; }
  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, email: user.email, displayName: user.displayName } });
});

router.get('/me', async (req: AuthRequest, res: Response) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) { res.status(401).json({ error: 'Требуется авторизация' }); return; }
  try {
    const payload = jwt.verify(header.slice(7), JWT_SECRET) as { userId: string };
    const user = await prisma.user.findUnique({ where: { id: payload.userId }, select: { id: true, email: true, displayName: true, createdAt: true } });
    if (!user) { res.status(404).json({ error: 'Пользователь не найден' }); return; }
    res.json({ user });
  } catch { res.status(401).json({ error: 'Неверный или просроченный токен' }); }
});

export default router;
