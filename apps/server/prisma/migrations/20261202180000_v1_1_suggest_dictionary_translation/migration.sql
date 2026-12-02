-- CreateEnum
CREATE TYPE "DefinitionSource" AS ENUM ('DICTIONARY_AI', 'AI', 'MANUAL');

-- CreateEnum
CREATE TYPE "AiPurpose" AS ENUM ('SENTENCE_FEEDBACK', 'WORD_SUGGEST');

-- AlterTable
ALTER TABLE "SentenceAttempt" DROP COLUMN "aiCalls",
DROP COLUMN "inputTokens",
DROP COLUMN "outputTokens";

-- AlterTable
ALTER TABLE "Settings" ADD COLUMN     "dailySuggestLimit" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN     "nativeLanguage" TEXT NOT NULL DEFAULT 'tr',
ADD COLUMN     "suggestTranslation" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Word" ADD COLUMN     "audioUrl" TEXT,
ADD COLUMN     "definitionSource" "DefinitionSource" NOT NULL DEFAULT 'MANUAL',
ADD COLUMN     "phonetic" TEXT,
ADD COLUMN     "translation" TEXT;

-- CreateTable
CREATE TABLE "AiCall" (
    "id" TEXT NOT NULL,
    "purpose" "AiPurpose" NOT NULL,
    "model" TEXT NOT NULL,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "termCount" INTEGER NOT NULL DEFAULT 0,
    "success" BOOLEAN NOT NULL,
    "errorCode" TEXT,
    "day" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiCall_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DictionaryEntry" (
    "id" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "payload" JSONB,
    "notFound" BOOLEAN NOT NULL DEFAULT false,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DictionaryEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiCall_purpose_day_idx" ON "AiCall"("purpose", "day");

-- CreateIndex
CREATE INDEX "AiCall_createdAt_idx" ON "AiCall"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "DictionaryEntry_term_key" ON "DictionaryEntry"("term");

