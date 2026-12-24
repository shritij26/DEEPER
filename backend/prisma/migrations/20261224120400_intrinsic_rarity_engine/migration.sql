-- CreateEnum
CREATE TYPE "ValidationStatus" AS ENUM ('EXACT', 'ALIAS', 'CORRECTED', 'INVALID', 'AMBIGUOUS', 'SKIPPED', 'DUPLICATE');

-- CreateEnum
CREATE TYPE "AliasType" AS ENUM ('SYNONYM', 'ABBREVIATION', 'SPELLING_VARIANT', 'SCIENTIFIC', 'COLLOQUIAL', 'LOCALIZED');

-- CreateEnum
CREATE TYPE "RarityTier" AS ENUM ('COMMON', 'UNCOMMON', 'RARE', 'VERY_RARE', 'DEEP_CUT', 'LEGENDARY');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- AlterTable
ALTER TABLE "GameSession" ADD COLUMN     "finalDepth" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "categoryId" TEXT,
ADD COLUMN     "isDailyEligible" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "rarityVersion" TEXT NOT NULL DEFAULT 'v2-intrinsic',
ADD COLUMN     "subcategoryId" TEXT;

-- AlterTable
ALTER TABLE "Submission" ADD COLUMN     "canonicalAnswerId" TEXT,
ADD COLUMN     "correctionConfidence" DOUBLE PRECISION,
ADD COLUMN     "intrinsicPoints" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "rarityTier" "RarityTier",
ADD COLUMN     "rarityVersion" TEXT NOT NULL DEFAULT 'v2-intrinsic',
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "validationStatus" "ValidationStatus" NOT NULL DEFAULT 'INVALID',
ADD COLUMN     "wasCorrected" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "parentCategoryId" TEXT,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CanonicalAnswer" (
    "id" TEXT NOT NULL,
    "canonicalName" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "description" TEXT,
    "factualMetadata" JSONB NOT NULL DEFAULT '{}',
    "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'VERIFIED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CanonicalAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnswerAlias" (
    "id" TEXT NOT NULL,
    "canonicalAnswerId" TEXT NOT NULL,
    "alias" TEXT NOT NULL,
    "normalizedAlias" TEXT NOT NULL,
    "aliasType" "AliasType" NOT NULL DEFAULT 'SYNONYM',
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnswerAlias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuestionAnswer" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "canonicalAnswerId" TEXT NOT NULL,
    "intrinsicRarityScore" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "rarityTier" "RarityTier" NOT NULL DEFAULT 'COMMON',
    "pointValue" INTEGER NOT NULL DEFAULT 10,
    "rarityExplanation" TEXT,
    "sourceReference" TEXT,
    "rarityVersion" TEXT NOT NULL DEFAULT 'v2-intrinsic',
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "familiarityScore" DOUBLE PRECISION,
    "prevalenceScore" DOUBLE PRECISION,
    "specificityScore" DOUBLE PRECISION,
    "geographicScore" DOUBLE PRECISION,
    "obscurityScore" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuestionAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");

-- CreateIndex
CREATE INDEX "Category_parentCategoryId_idx" ON "Category"("parentCategoryId");

-- CreateIndex
CREATE INDEX "Category_name_idx" ON "Category"("name");

-- CreateIndex
CREATE UNIQUE INDEX "CanonicalAnswer_normalizedName_key" ON "CanonicalAnswer"("normalizedName");

-- CreateIndex
CREATE INDEX "CanonicalAnswer_normalizedName_idx" ON "CanonicalAnswer"("normalizedName");

-- CreateIndex
CREATE INDEX "CanonicalAnswer_verificationStatus_idx" ON "CanonicalAnswer"("verificationStatus");

-- CreateIndex
CREATE INDEX "AnswerAlias_normalizedAlias_idx" ON "AnswerAlias"("normalizedAlias");

-- CreateIndex
CREATE INDEX "AnswerAlias_canonicalAnswerId_isVerified_idx" ON "AnswerAlias"("canonicalAnswerId", "isVerified");

-- CreateIndex
CREATE UNIQUE INDEX "AnswerAlias_canonicalAnswerId_normalizedAlias_key" ON "AnswerAlias"("canonicalAnswerId", "normalizedAlias");

-- CreateIndex
CREATE INDEX "QuestionAnswer_questionId_isVerified_idx" ON "QuestionAnswer"("questionId", "isVerified");

-- CreateIndex
CREATE INDEX "QuestionAnswer_questionId_rarityTier_idx" ON "QuestionAnswer"("questionId", "rarityTier");

-- CreateIndex
CREATE INDEX "QuestionAnswer_canonicalAnswerId_idx" ON "QuestionAnswer"("canonicalAnswerId");

-- CreateIndex
CREATE UNIQUE INDEX "QuestionAnswer_questionId_canonicalAnswerId_key" ON "QuestionAnswer"("questionId", "canonicalAnswerId");

-- CreateIndex
CREATE INDEX "Question_categoryId_isActive_idx" ON "Question"("categoryId", "isActive");

-- CreateIndex
CREATE INDEX "Question_subcategoryId_isActive_idx" ON "Question"("subcategoryId", "isActive");

-- CreateIndex
CREATE INDEX "Question_isActive_isDailyEligible_idx" ON "Question"("isActive", "isDailyEligible");

-- CreateIndex
CREATE INDEX "Submission_questionId_canonicalAnswerId_idx" ON "Submission"("questionId", "canonicalAnswerId");

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_parentCategoryId_fkey" FOREIGN KEY ("parentCategoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Question" ADD CONSTRAINT "Question_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Question" ADD CONSTRAINT "Question_subcategoryId_fkey" FOREIGN KEY ("subcategoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnswerAlias" ADD CONSTRAINT "AnswerAlias_canonicalAnswerId_fkey" FOREIGN KEY ("canonicalAnswerId") REFERENCES "CanonicalAnswer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestionAnswer" ADD CONSTRAINT "QuestionAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestionAnswer" ADD CONSTRAINT "QuestionAnswer_canonicalAnswerId_fkey" FOREIGN KEY ("canonicalAnswerId") REFERENCES "CanonicalAnswer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_canonicalAnswerId_fkey" FOREIGN KEY ("canonicalAnswerId") REFERENCES "CanonicalAnswer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
