import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('demo1234', 10);

  const user = await prisma.user.upsert({
    where: { email: 'demo@quiz.live' },
    update: {},
    create: {
      email: 'demo@quiz.live',
      passwordHash,
      displayName: 'Demo User',
    },
  });

  const quiz = await prisma.quiz.create({
    data: {
      ownerId: user.id,
      title: 'Знание веб-технологий',
      description: 'Быстрый тест на знание основ веб-разработки',
      defaultTimePerQuestion: 15,
      questions: {
        create: [
          {
            type: 'TEXT', choiceType: 'SINGLE', prompt: 'Какой тег используется для самого большого заголовка в HTML?', order: 0, points: 1000,
            options: { create: [
              { label: '<h6>', isCorrect: false, order: 0 },
              { label: '<h1>', isCorrect: true, order: 1 },
              { label: '<header>', isCorrect: false, order: 2 },
              { label: '<head>', isCorrect: false, order: 3 },
            ]}
          },
          {
            type: 'TEXT', choiceType: 'SINGLE', prompt: 'Что делает CSS-свойство "display: flex"?', order: 1, points: 1000,
            options: { create: [
              { label: 'Скрывает элемент', isCorrect: false, order: 0 },
              { label: 'Делает элемент блочным', isCorrect: false, order: 1 },
              { label: 'Создаёт flex-контейнер', isCorrect: true, order: 2 },
              { label: 'Выравнивает текст по центру', isCorrect: false, order: 3 },
            ]}
          },
          {
            type: 'TEXT', choiceType: 'SINGLE', prompt: 'Какой метод массива в JavaScript возвращает новый массив?', order: 2, points: 1000,
            options: { create: [
              { label: '.forEach()', isCorrect: false, order: 0 },
              { label: '.map()', isCorrect: true, order: 1 },
              { label: '.push()', isCorrect: false, order: 2 },
              { label: '.splice()', isCorrect: false, order: 3 },
            ]}
          },
          {
            type: 'TEXT', choiceType: 'MULTIPLE', prompt: 'Какие из этих языков являются серверными? (несколько вариантов)', order: 3, points: 1500,
            options: { create: [
              { label: 'PHP', isCorrect: true, order: 0 },
              { label: 'JavaScript (Node.js)', isCorrect: true, order: 1 },
              { label: 'CSS', isCorrect: false, order: 2 },
              { label: 'Python', isCorrect: true, order: 3 },
            ]}
          },
          {
            type: 'TEXT', choiceType: 'SINGLE', prompt: 'Какой протокол используется для безопасной передачи данных в интернете?', order: 4, points: 1000,
            options: { create: [
              { label: 'HTTP', isCorrect: false, order: 0 },
              { label: 'FTP', isCorrect: false, order: 1 },
              { label: 'HTTPS', isCorrect: true, order: 2 },
              { label: 'SMTP', isCorrect: false, order: 3 },
            ]}
          },
        ],
      },
    },
    include: { questions: { include: { options: true } } },
  });

  console.log(`Создан пользователь: ${user.email}`);
  console.log(`Создан квиз: "${quiz.title}" с ${quiz.questions.length} вопросами`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
