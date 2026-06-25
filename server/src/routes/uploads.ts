import { Router, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import { randomUUID } from 'crypto';
import fs from 'fs';
import { AuthRequest } from '../middleware/auth';

const router = Router();
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => cb(null, randomUUID() + path.extname(file.originalname)),
});

const fileFilter = (_req: Express.Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) cb(null, true);
  else cb(new Error('Разрешены только jpeg, png, webp'));
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });

router.post('/image', upload.single('image'), (req: AuthRequest, res: Response) => {
  if (!req.file) { res.status(400).json({ error: 'Файл не загружен' }); return; }
  res.json({ url: `/uploads/${req.file.filename}` });
});

router.use((err: Error, _req: Express.Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') { res.status(400).json({ error: 'Файл слишком большой (макс. 5MB)' }); return; }
    res.status(400).json({ error: err.message }); return;
  }
  if (err.message === 'Разрешены только jpeg, png, webp') { res.status(400).json({ error: err.message }); return; }
  res.status(500).json({ error: 'Ошибка загрузки файла' });
});

export default router;
