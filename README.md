# VK квизы (летняя практика)
<img width="1920" height="1080" alt="main_page" src="https://github.com/user-attachments/assets/c69d777b-7689-4fdd-a726-44d540215743" />

Веб-приложение для проведения интерактивных викторин в реальном времени по аналогии с Kahoot. Ведущий создаёт квиз, запускает игровую комнату и раздаёт 6-значный код участникам. Участники отвечают на вопросы синхронно, а очки начисляются с учётом скорости ответа.

---

## Содержание

- [Стек технологий](#стек-технологий)
- [Архитектура](#архитектура)
- [Структура проекта](#структура-проекта)
- [Быстрый старт](#быстрый-старт)
- [Переменные окружения](#переменные-окружения)
- [Скрипты](#скрипты)
- [API Reference](#api-reference)
- [Socket.io события](#socketio-события)
- [Схема базы данных](#схема-базы-данных)
- [Функциональность](#функциональность)

---

## Стек технологий

### Сервер

- Node.js 20+
- Express 4
- Socket.io 4
- Prisma 5 + SQLite
- TypeScript 5
- Zod 3
- JWT (jsonwebtoken 9)

### Клиент

- React 18
- TypeScript 5
- Vite 5
- Tailwind CSS 3
- React Router 6
- Axios 1
- Socket.io-client 4

---

## Архитектура

```mermaid
flowchart TD
    Browser["Браузер (React)"]

    subgraph Server["Node.js сервер"]
        Express["Express REST API"]
        SocketIO["Socket.io"]
        LiveSessions["liveSessions Map
(in-memory)"]
        Scoring["scoring.ts"]
    end

    subgraph DB["База данных"]
        Prisma["Prisma ORM"]
        SQLite["SQLite"]
    end

    Browser -- "HTTP/REST (Axios)" --> Express
    Browser -- "WebSocket" --> SocketIO

    Express --> Prisma
    SocketIO --> LiveSessions
    SocketIO --> Scoring
    Scoring --> Prisma
    Prisma --> SQLite
```

Игровое состояние в процессе сессии хранится **в памяти** (`liveSessions.ts`) для минимальной задержки. По завершении сессии результаты сохраняются в базу данных через Prisma.

---

## Структура проекта

```
quizlive/
├── server/
│   ├── prisma/
│   │   ├── schema.prisma          # Схема БД
│   │   ├── seed.ts                # Тестовые данные
│   │   └── dev.db                 # SQLite-файл
│   ├── src/
│   │   ├── index.ts               # Точка входа, регистрация роутов
│   │   ├── socket.ts              # Вся логика Socket.io игры
│   │   ├── routes/
│   │   │   ├── auth.ts            # Регистрация, вход, /me
│   │   │   ├── quizzes.ts         # CRUD квизов и вопросов
│   │   │   ├── sessions.ts        # Создание комнат, результаты
│   │   │   ├── me.ts              # Профиль пользователя, история участий
│   │   │   └── uploads.ts         # Загрузка изображений
│   │   ├── lib/
│   │   │   ├── liveSessions.ts    # In-memory хранилище активных сессий
│   │   │   └── scoring.ts         # Формула начисления очков
│   │   ├── middleware/
│   │   │   └── auth.ts            # JWT-middleware
│   │   └── validation/
│   │       └── schemas.ts         # Zod-схемы валидации
│   ├── uploads/                   # Загруженные изображения вопросов
│   ├── package.json
│   └── tsconfig.json
│
└── client/
    ├── src/
    │   ├── main.tsx               # Точка входа React
    │   ├── App.tsx                # Роутинг, ProtectedRoute / GuestRoute
    │   ├── api/
    │   │   ├── client.ts          # Axios-инстанс с JWT-интерцептором
    │   │   ├── quizzes.ts         # Запросы к /api/quizzes
    │   │   ├── sessions.ts        # Запросы к /api/sessions
    │   │   ├── me.ts              # Запросы к /api/me
    │   │   └── socket.ts          # Socket.io-клиент
    │   ├── context/
    │   │   └── AuthContext.tsx    # Глобальное состояние аутентификации
    │   └── pages/
    │       ├── Login.tsx          # Страница входа
    │       ├── Register.tsx       # Страница регистрации
    │       ├── QuizList.tsx       # Главная — список квизов
    │       ├── QuizEditor.tsx     # Создание и редактирование квиза
    │       ├── JoinSession.tsx    # Вход в комнату по коду
    │       ├── PlaySession.tsx    # Игровой процесс (хост и участник)
    │       └── Profile.tsx        # Профиль, история квизов и очки
    ├── index.html
    ├── vite.config.ts
    ├── tailwind.config.ts
    └── tsconfig.json
```

---

## Быстрый старт

### Требования

- Node.js 20+
- npm 10+

### Установка

```bash
git clone https://github.com/your-username/quizlive.git
cd quizlive
```

```bash
# Установить зависимости сервера
cd server && npm install

# Установить зависимости клиента
cd ../client && npm install
```

### Инициализация базы данных

```bash
cd server
npx prisma db push     # создать таблицы из schema.prisma
npm run db:seed        # заполнить тестовыми данными (опционально)
```

### Docker (рекомендуется)

```bash
docker compose up --build
```

Приложение будет доступно на `http://localhost`. Данные базы данных и загруженные изображения сохраняются в Docker volumes между перезапусками.

### Запуск в режиме разработки

```bash
# Терминал 1 — сервер
cd server && npm run dev
# Сервер запустится на http://localhost:3001

# Терминал 2 — клиент
cd client && npm run dev
# Клиент запустится на http://localhost:5173
```

---

## Переменные окружения

Создать файл `server/.env`:

```env
DATABASE_URL="file:./prisma/dev.db"
JWT_SECRET="your-secret-key-min-32-chars"
PORT=3001
CLIENT_URL="http://localhost:5173"
```

| Переменная | Описание | Пример |
|---|---|---|
| `DATABASE_URL` | Путь к SQLite-файлу | `file:./prisma/dev.db` |
| `JWT_SECRET` | Секрет для подписи токенов | любая длинная строка |
| `PORT` | Порт HTTP-сервера | `3001` |
| `CLIENT_URL` | Origin клиента для CORS | `http://localhost:5173` |

---

## Скрипты

### Сервер (`/server`)

| Команда | Описание |
|---|---|
| `npm run dev` | Запуск сервера с hot-reload через tsx |
| `npm run db:push` | Применить схему Prisma к базе данных |
| `npm run db:seed` | Заполнить базу тестовыми данными |

### Клиент (`/client`)

| Команда | Описание |
|---|---|
| `npm run dev` | Запуск dev-сервера Vite |
| `npm run build` | Сборка для продакшена в `dist/` |
| `npm run preview` | Предпросмотр production-сборки |

---

## API Reference

Все защищённые маршруты требуют заголовка:

```
Authorization: Bearer <token>
```

### Аутентификация

| Метод | Путь | Защита | Описание |
|---|---|---|---|
| `POST` | `/api/auth/register` | — | Регистрация нового пользователя |
| `POST` | `/api/auth/login` | — | Вход, возвращает JWT |
| `GET` | `/api/auth/me` | JWT | Данные текущего пользователя |

**POST /api/auth/register**

```json
// Request
{
  "email": "user@example.com",
  "password": "password123",
  "displayName": "Иван Иванов"
}

// Response 201
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5...",
  "user": { "id": "...", "email": "...", "displayName": "..." }
}
```

### Квизы

| Метод | Путь | Описание |
|---|---|---|
| `GET` | `/api/quizzes` | Список квизов текущего пользователя |
| `POST` | `/api/quizzes` | Создать квиз |
| `GET` | `/api/quizzes/:id` | Получить квиз с вопросами |
| `PATCH` | `/api/quizzes/:id` | Обновить квиз |
| `DELETE` | `/api/quizzes/:id` | Удалить квиз |
| `POST` | `/api/quizzes/:id/questions` | Добавить вопрос |
| `PATCH` | `/api/quizzes/questions/:id` | Обновить вопрос |
| `DELETE` | `/api/quizzes/questions/:id` | Удалить вопрос |

### Сессии

| Метод | Путь | Описание |
|---|---|---|
| `POST` | `/api/sessions` | Создать игровую комнату |
| `GET` | `/api/sessions/:id/results` | Итоговая таблица лидеров |
| `GET` | `/api/public/sessions/by-code/:code` | Информация о комнате по коду (публичный) |

### Профиль

| Метод | Путь | Описание |
|---|---|---|
| `GET` | `/api/me/quizzes` | Квизы пользователя |
| `GET` | `/api/me/participations` | История участий и очки за каждый квиз |

### Загрузка файлов

| Метод | Путь | Описание |
|---|---|---|
| `POST` | `/api/uploads/image` | Загрузить изображение (multipart/form-data, поле `image`) |

---

## Socket.io события

Подключение: `ws://localhost:3001` (path: `/socket.io`)

### Client → Server

| Событие | Payload | Описание |
|---|---|---|
| `room:join` | `{ roomCode, userId, nickname, isHost }` | Войти в комнату |
| `host:next_question` | `{ sessionId }` | Перейти к следующему вопросу (только хост) |
| `participant:submit_answer` | `{ sessionId, questionId, selectedOptionIds }` | Отправить ответ |

### Server → Client

| Событие | Payload | Описание |
|---|---|---|
| `room:state` | `{ participants, status }` | Текущее состояние лобби |
| `participant:joined` | `{ id, nickname }` | Новый участник подключился |
| `session:question` | `{ question, idx, total, durationMs }` | Начало нового вопроса |
| `session:question_ended` | `{ correctOptionIds, scores }` | Результаты вопроса |
| `session:finished` | `{ leaderboard }` | Конец игры, итоговый рейтинг |
| `room:error` | `{ message }` | Ошибка (комната не найдена и т.д.) |

---

## Схема базы данных

```mermaid
erDiagram
    User {
        string id PK
        string email
        string passwordHash
        string displayName
        datetime createdAt
    }
    Quiz {
        string id PK
        string ownerId FK
        string title
        string description
        int defaultTimePerQuestion
        datetime createdAt
    }
    Question {
        string id PK
        string quizId FK
        string type
        string choiceType
        string prompt
        string imageUrl
        int timeLimitSec
        int points
        int order
    }
    AnswerOption {
        string id PK
        string questionId FK
        string label
        string imageUrl
        boolean isCorrect
        int order
    }
    QuizSession {
        string id PK
        string quizId FK
        string hostId FK
        string roomCode
        string status
        int currentQuestionIdx
        datetime createdAt
    }
    Participant {
        string id PK
        string sessionId FK
        string userId FK
        string nickname
        datetime joinedAt
    }
    Response {
        string id PK
        string sessionId FK
        string participantId FK
        string questionId FK
        string selectedOptionIds
        boolean isCorrect
        int pointsAwarded
        int responseTimeMs
        datetime answeredAt
    }

    User ||--o{ Quiz : "создаёт"
    User ||--o{ QuizSession : "ведёт"
    User ||--o{ Participant : "участвует как"
    Quiz ||--o{ Question : "содержит"
    Quiz ||--o{ QuizSession : "запускается в"
    Question ||--o{ AnswerOption : "имеет"
    QuizSession ||--o{ Participant : "включает"
    QuizSession ||--o{ Response : "собирает"
    Participant ||--o{ Response : "отправляет"
```

---

## Функциональность

### Аутентификация
- Регистрация и вход по email и паролю
- JWT-токен хранится в `localStorage`
- Защищённые и гостевые маршруты на клиенте

### Управление квизами
- Создание, редактирование и удаление квизов
- Два типа вопросов: текстовый (`TEXT`) и с изображением (`IMAGE`)
- Два режима ответа: одиночный выбор (`SINGLE`) и множественный (`MULTIPLE`)
- Настройка времени на вопрос и количества очков
- Загрузка изображений для вопросов и вариантов ответа

### Игровой процесс
- Хост создаёт комнату и получает 6-значный код
- Участники подключаются по коду без предварительной регистрации (нужен только никнейм)
- Синхронный таймер для всех участников через Socket.io
- Автоматический переход к следующему вопросу по истечении времени

### Начисление очков
Очки за вопрос рассчитываются по формуле, аналогичной Kahoot:

```
score = maxPoints × (1 - responseTime / timeLimit × 0.5)
```

Максимум начисляется при ответе в первую половину отведённого времени.

### Профиль и история
- Страница профиля с аватаром (инициалы) и статистикой
- Общее количество сыгранных квизов, суммарные и лучшие очки
- Хронологический список всех участий с названием квиза, кодом комнаты и набранными очками
