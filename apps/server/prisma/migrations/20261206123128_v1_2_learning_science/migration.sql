-- CreateEnum
CREATE TYPE "EntryType" AS ENUM ('WORD', 'COLLOCATION', 'IDIOM');

-- CreateEnum
CREATE TYPE "SourceType" AS ENUM ('BOOK', 'FILM', 'SERIES', 'ARTICLE', 'OTHER');

-- CreateEnum
CREATE TYPE "EncounterKind" AS ENUM ('WILD', 'READING');

-- CreateEnum
CREATE TYPE "QueueOrder" AS ENUM ('FIFO', 'FREQUENCY');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AiPurpose" ADD VALUE 'MNEMONIC';
ALTER TYPE "AiPurpose" ADD VALUE 'READING';

-- AlterEnum
ALTER TYPE "ReviewFormat" ADD VALUE 'COLLOCATION_CLOZE';

-- AlterEnum
ALTER TYPE "ReviewSource" ADD VALUE 'INTRO_RECALL';

-- AlterTable
ALTER TABLE "Settings" ADD COLUMN     "dailyReadingLimit" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "introRecallTarget" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "leechThreshold" INTEGER NOT NULL DEFAULT 4,
ADD COLUMN     "newWordSuggestionSnoozedUntil" TIMESTAMP(3),
ADD COLUMN     "queueOrder" "QueueOrder" NOT NULL DEFAULT 'FIFO';

-- AlterTable
ALTER TABLE "Word" ADD COLUMN     "collocationNote" TEXT,
ADD COLUMN     "collocations" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "contextSentence" TEXT,
ADD COLUMN     "entryType" "EntryType" NOT NULL DEFAULT 'WORD',
ADD COLUMN     "frequencyRank" INTEGER,
ADD COLUMN     "isLeech" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "l1Mismatch" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "leechSnoozedUntilLapses" INTEGER,
ADD COLUMN     "mnemonic" TEXT,
ADD COLUMN     "mnemonicSetAtLapses" INTEGER,
ADD COLUMN     "origin" TEXT,
ADD COLUMN     "sourceTitle" TEXT,
ADD COLUMN     "sourceType" "SourceType";

-- CreateTable
CREATE TABLE "Encounter" (
    "id" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "kind" "EncounterKind" NOT NULL,
    "sourceTitle" TEXT,
    "contextSentence" TEXT,
    "readingPassageId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Encounter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReadingPassage" (
    "id" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "topic" TEXT NOT NULL,
    "wordIds" TEXT[],
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "ReadingPassage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Encounter_wordId_createdAt_idx" ON "Encounter"("wordId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Encounter_wordId_readingPassageId_key" ON "Encounter"("wordId", "readingPassageId");

-- CreateIndex
CREATE INDEX "ReadingPassage_day_createdAt_idx" ON "ReadingPassage"("day", "createdAt");

-- CreateIndex
CREATE INDEX "Word_sourceTitle_idx" ON "Word"("sourceTitle");

-- AddForeignKey
ALTER TABLE "Encounter" ADD CONSTRAINT "Encounter_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Encounter" ADD CONSTRAINT "Encounter_readingPassageId_fkey" FOREIGN KEY ("readingPassageId") REFERENCES "ReadingPassage"("id") ON DELETE SET NULL ON UPDATE CASCADE;
