import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import path from 'path';
import { PrismaClient } from '@prisma/client';
import { Server } from 'socket.io';
import authRoutes from './routes/auth';
import quizRoutes from './routes/quizzes';
import sessionRoutes from './routes/sessions';
import meRoutes from './routes/me';
import uploadRoutes from './routes/uploads';
import { authMiddleware } from './middleware/auth';
import { initSocket } from './socket';
import { liveSessions } from './lib/liveSessions';

export const prisma = new PrismaClient();
const app = express();
const server = http.createServer(app);

const PORT = parseInt(process.env.PORT || '3001', 10);
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

const io = new Server(server, {
  cors: { origin: CLIENT_URL, methods: ['GET', 'POST'] },
  path: '/socket.io'
});
initSocket(io);

app.use(cors({ origin: CLIENT_URL, credentials: true }));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Публичные роуты
app.use('/api/auth', authRoutes);
app.get('/api/public/sessions/by-code/:roomCode', async (req, res) => {
  try {
    const session = await prisma.quizSession.findUnique({
      where: { roomCode: req.params.roomCode.toUpperCase() },
      include: { quiz: { select: { title: true } } },
    });
    if (!session || session.status === 'FINISHED') return res.status(404).json({ error: 'Комната не найдена' });
    const live = liveSessions.get(session.id);
    res.json({ id: session.id, roomCode: session.roomCode, status: session.status, quizTitle: session.quiz.title, participantCount: live ? live.participants.size : 0 });
  } catch (err) {
    res.status(500).json({ error: 'Не удалось получить информацию о комнате' });
  }
});

// Защищенные роуты (требуют JWT)
app.use('/api/quizzes', authMiddleware, quizRoutes);
app.use('/api/sessions', authMiddleware, sessionRoutes);
app.use('/api/me', authMiddleware, meRoutes);
app.use('/api/uploads', authMiddleware, uploadRoutes);

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

server.listen(PORT, () => console.log(`Сервер: http://localhost:${PORT}`));
