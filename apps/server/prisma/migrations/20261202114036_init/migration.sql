-- CreateEnum
CREATE TYPE "WordStatus" AS ENUM ('QUEUED', 'LEARNING', 'LEARNED');

-- CreateEnum
CREATE TYPE "CardState" AS ENUM ('NEW', 'LEARNING', 'REVIEW', 'RELEARNING');

-- CreateEnum
CREATE TYPE "Rating" AS ENUM ('AGAIN', 'HARD', 'GOOD', 'EASY');

-- CreateEnum
CREATE TYPE "ReviewFormat" AS ENUM ('RECOGNITION', 'PRODUCTION', 'CLOZE', 'SENTENCE');

-- CreateEnum
CREATE TYPE "ReviewSource" AS ENUM ('SESSION', 'QUIZ_NOTIFICATION', 'SENTENCE_TASK');

-- CreateEnum
CREATE TYPE "Verdict" AS ENUM ('CORRECT', 'MINOR_ISSUES', 'INCORRECT');

-- CreateEnum
CREATE TYPE "SentenceMode" AS ENUM ('PER_WORD', 'PARAGRAPH');

-- CreateEnum
CREATE TYPE "SessionStep" AS ENUM ('REVIEWS', 'SENTENCES', 'NEW_WORDS', 'DONE');

-- CreateTable
CREATE TABLE "Word" (
    "id" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "termNormalized" TEXT NOT NULL,
    "definition" TEXT NOT NULL,
    "examples" TEXT[],
    "partOfSpeech" TEXT,
    "notes" TEXT,
    "confusableGroup" TEXT,
    "status" "WordStatus" NOT NULL DEFAULT 'QUEUED',
    "queuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "introducedAt" TIMESTAMP(3),
    "learnedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "due" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "stability" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "difficulty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "elapsedDays" INTEGER NOT NULL DEFAULT 0,
    "scheduledDays" INTEGER NOT NULL DEFAULT 0,
    "learningSteps" INTEGER NOT NULL DEFAULT 0,
    "reps" INTEGER NOT NULL DEFAULT 0,
    "lapses" INTEGER NOT NULL DEFAULT 0,
    "state" "CardState" NOT NULL DEFAULT 'NEW',
    "scheduleStatus" TEXT NOT NULL DEFAULT 'new',
    "lastReview" TIMESTAMP(3),
    "introducedInSessionId" TEXT,

    CONSTRAINT "Word_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewLog" (
    "id" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "rating" "Rating" NOT NULL,
    "format" "ReviewFormat" NOT NULL,
    "source" "ReviewSource" NOT NULL,
    "responseMs" INTEGER,
    "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewDay" DATE NOT NULL,
    "scheduled" BOOLEAN NOT NULL,
    "typedAnswer" TEXT,
    "overridden" BOOLEAN NOT NULL DEFAULT false,
    "sessionId" TEXT,
    "sentenceAttemptId" TEXT,

    CONSTRAINT "ReviewLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SentenceAttempt" (
    "id" TEXT NOT NULL,
    "mode" "SentenceMode" NOT NULL,
    "text" TEXT NOT NULL,
    "verdict" "Verdict",
    "correctedText" TEXT,
    "explanation" TEXT,
    "model" TEXT,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "aiCalls" INTEGER NOT NULL DEFAULT 0,
    "errorCode" TEXT,
    "day" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SentenceAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SentenceAttemptWord" (
    "attemptId" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "verdict" "Verdict",
    "note" TEXT,

    CONSTRAINT "SentenceAttemptWord_pkey" PRIMARY KEY ("attemptId","wordId")
);

-- CreateTable
CREATE TABLE "DailySession" (
    "id" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "step" "SessionStep" NOT NULL DEFAULT 'REVIEWS',
    "sentenceWordIds" TEXT[],
    "newWordIds" TEXT[],
    "newPickedAt" TIMESTAMP(3),
    "newWordsCap" INTEGER NOT NULL,
    "backlogReason" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "DailySession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushSubscription" (
    "id" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuizPush" (
    "id" TEXT NOT NULL,
    "slot" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answeredAt" TIMESTAMP(3),

    CONSTRAINT "QuizPush_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "newWordsPerDay" INTEGER NOT NULL DEFAULT 6,
    "quizTimes" TEXT[] DEFAULT ARRAY['11:00', '15:00', '19:00']::TEXT[],
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Baku',
    "dailyAiCallLimit" INTEGER NOT NULL DEFAULT 60,
    "quietHoursStart" TEXT DEFAULT '22:00',
    "quietHoursEnd" TEXT DEFAULT '08:00',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Word_status_queuedAt_idx" ON "Word"("status", "queuedAt");

-- CreateIndex
CREATE INDEX "Word_status_due_idx" ON "Word"("status", "due");

-- CreateIndex
CREATE INDEX "Word_termNormalized_idx" ON "Word"("termNormalized");

-- CreateIndex
CREATE INDEX "ReviewLog_wordId_reviewDay_idx" ON "ReviewLog"("wordId", "reviewDay");

-- CreateIndex
CREATE INDEX "ReviewLog_reviewDay_idx" ON "ReviewLog"("reviewDay");

-- CreateIndex
CREATE INDEX "SentenceAttempt_day_idx" ON "SentenceAttempt"("day");

-- CreateIndex
CREATE INDEX "SentenceAttempt_createdAt_idx" ON "SentenceAttempt"("createdAt");

-- CreateIndex
CREATE INDEX "SentenceAttemptWord_wordId_idx" ON "SentenceAttemptWord"("wordId");

-- CreateIndex
CREATE UNIQUE INDEX "DailySession_day_key" ON "DailySession"("day");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");

-- CreateIndex
CREATE UNIQUE INDEX "QuizPush_slot_key" ON "QuizPush"("slot");

-- CreateIndex
CREATE INDEX "QuizPush_wordId_idx" ON "QuizPush"("wordId");

-- AddForeignKey
ALTER TABLE "Word" ADD CONSTRAINT "Word_introducedInSessionId_fkey" FOREIGN KEY ("introducedInSessionId") REFERENCES "DailySession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewLog" ADD CONSTRAINT "ReviewLog_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewLog" ADD CONSTRAINT "ReviewLog_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "DailySession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewLog" ADD CONSTRAINT "ReviewLog_sentenceAttemptId_fkey" FOREIGN KEY ("sentenceAttemptId") REFERENCES "SentenceAttempt"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SentenceAttemptWord" ADD CONSTRAINT "SentenceAttemptWord_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "SentenceAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SentenceAttemptWord" ADD CONSTRAINT "SentenceAttemptWord_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuizPush" ADD CONSTRAINT "QuizPush_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE CASCADE ON UPDATE CASCADE;
