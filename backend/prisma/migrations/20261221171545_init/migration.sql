-- CreateEnum
CREATE TYPE "PlanStatus" AS ENUM ('PLANNED', 'IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "ExecutionStatus" AS ENUM ('PLANNED', 'PENDING', 'COMPLETED', 'PARTIAL', 'SKIPPED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "LoadKind" AS ENUM ('ABSOLUTE', 'PERCENT_1RM');

-- CreateEnum
CREATE TYPE "PublicationStatus" AS ENUM ('LOCAL', 'PENDING', 'SYNCED', 'OUTDATED', 'CONFLICT', 'ERROR');

-- CreateEnum
CREATE TYPE "OutboxStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- CreateEnum
CREATE TYPE "LinkOrigin" AS ENUM ('AUTO', 'MANUAL');

-- CreateEnum
CREATE TYPE "EvaluationScope" AS ENUM ('SESSION', 'WEEK', 'CYCLE');

-- CreateTable
CREATE TABLE "user" (
    "id" UUID NOT NULL,
    "hevyUserId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "profilePicUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hevy_credential" (
    "userId" UUID NOT NULL,
    "accessTokenEnc" TEXT NOT NULL,
    "refreshTokenEnc" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "scopes" TEXT NOT NULL,
    "refreshLockedUntil" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hevy_credential_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "program" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "objective" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "program_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "macrocycle" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "objective" TEXT NOT NULL,
    "startDate" DATE,
    "weeks" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "macrocycle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mesocycle" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "macrocycleId" UUID NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "phase" TEXT NOT NULL,
    "objective" TEXT NOT NULL,
    "weeks" INTEGER NOT NULL,
    "deloadOptional" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "mesocycle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "microcycle" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "mesocycleId" UUID NOT NULL,
    "weekIndex" INTEGER NOT NULL,
    "status" "PlanStatus" NOT NULL DEFAULT 'PLANNED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "microcycle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "routine_template" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "content" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "routine_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "planned_session" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "microcycleId" UUID NOT NULL,
    "templateId" UUID,
    "day" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "scheduledDate" DATE,
    "executionStatus" "ExecutionStatus" NOT NULL DEFAULT 'PLANNED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "planned_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "planned_exercise" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "exerciseTemplateId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "planned_exercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "planned_set" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "exerciseId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "setType" TEXT NOT NULL,
    "repsMin" INTEGER,
    "repsMax" INTEGER,
    "loadKind" "LoadKind",
    "loadValue" DOUBLE PRECISION,
    "rpe" DOUBLE PRECISION,
    "rir" DOUBLE PRECISION,
    "restSeconds" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "planned_set_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exercise_template" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "hevyId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" TEXT,
    "primaryMuscleGroup" TEXT,
    "isCustom" BOOLEAN NOT NULL DEFAULT false,
    "raw" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exercise_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "performed_workout" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "hevyWorkoutId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "hevyUpdatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "raw" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "performed_workout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "performed_exercise" (
    "id" UUID NOT NULL,
    "workoutId" UUID NOT NULL,
    "exerciseTemplateId" UUID NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "performed_exercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "performed_set" (
    "id" UUID NOT NULL,
    "exerciseId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "setType" TEXT NOT NULL,
    "reps" INTEGER,
    "weightKg" DOUBLE PRECISION,
    "rpe" DOUBLE PRECISION,
    "durationSeconds" INTEGER,
    "distanceMeters" DOUBLE PRECISION,

    CONSTRAINT "performed_set_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "publication" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "hevyRoutineId" TEXT,
    "status" "PublicationStatus" NOT NULL DEFAULT 'LOCAL',
    "payloadSnapshot" JSONB NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "lastError" TEXT,
    "lastCheckedRemoteAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "publication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_outbox" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" UUID NOT NULL,
    "op" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "status" "OutboxStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sync_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_cursor" (
    "userId" UUID NOT NULL,
    "resource" TEXT NOT NULL,
    "cursor" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sync_cursor_pkey" PRIMARY KEY ("userId","resource")
);

-- CreateTable
CREATE TABLE "webhook_event" (
    "id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "hevyWorkoutId" TEXT NOT NULL,
    "hevyUserId" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "webhook_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_link" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "performedWorkoutId" UUID NOT NULL,
    "origin" "LinkOrigin" NOT NULL,
    "evidence" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_link_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evaluation" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "scope" "EvaluationScope" NOT NULL,
    "scopeId" UUID NOT NULL,
    "metrics" JSONB NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evaluation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_hevyUserId_key" ON "user"("hevyUserId");

-- CreateIndex
CREATE INDEX "program_userId_updatedAt_idx" ON "program"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "macrocycle_userId_updatedAt_idx" ON "macrocycle"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "mesocycle_userId_updatedAt_idx" ON "mesocycle"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "microcycle_userId_updatedAt_idx" ON "microcycle"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "routine_template_userId_updatedAt_idx" ON "routine_template"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "planned_session_userId_updatedAt_idx" ON "planned_session"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "planned_exercise_userId_updatedAt_idx" ON "planned_exercise"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "planned_set_userId_updatedAt_idx" ON "planned_set"("userId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "exercise_template_userId_hevyId_key" ON "exercise_template"("userId", "hevyId");

-- CreateIndex
CREATE INDEX "performed_workout_userId_startedAt_idx" ON "performed_workout"("userId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "performed_workout_userId_hevyWorkoutId_key" ON "performed_workout"("userId", "hevyWorkoutId");

-- CreateIndex
CREATE UNIQUE INDEX "publication_idempotencyKey_key" ON "publication"("idempotencyKey");

-- CreateIndex
CREATE INDEX "publication_userId_status_idx" ON "publication"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "sync_outbox_idempotencyKey_key" ON "sync_outbox"("idempotencyKey");

-- CreateIndex
CREATE INDEX "sync_outbox_status_nextAttemptAt_idx" ON "sync_outbox"("status", "nextAttemptAt");

-- CreateIndex
CREATE UNIQUE INDEX "webhook_event_hevyWorkoutId_type_key" ON "webhook_event"("hevyWorkoutId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "session_link_sessionId_performedWorkoutId_key" ON "session_link"("sessionId", "performedWorkoutId");

-- CreateIndex
CREATE INDEX "evaluation_userId_scope_scopeId_idx" ON "evaluation"("userId", "scope", "scopeId");

-- AddForeignKey
ALTER TABLE "hevy_credential" ADD CONSTRAINT "hevy_credential_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "program" ADD CONSTRAINT "program_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "macrocycle" ADD CONSTRAINT "macrocycle_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "macrocycle" ADD CONSTRAINT "macrocycle_programId_fkey" FOREIGN KEY ("programId") REFERENCES "program"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mesocycle" ADD CONSTRAINT "mesocycle_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mesocycle" ADD CONSTRAINT "mesocycle_macrocycleId_fkey" FOREIGN KEY ("macrocycleId") REFERENCES "macrocycle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "microcycle" ADD CONSTRAINT "microcycle_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "microcycle" ADD CONSTRAINT "microcycle_mesocycleId_fkey" FOREIGN KEY ("mesocycleId") REFERENCES "mesocycle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "routine_template" ADD CONSTRAINT "routine_template_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_session" ADD CONSTRAINT "planned_session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_session" ADD CONSTRAINT "planned_session_microcycleId_fkey" FOREIGN KEY ("microcycleId") REFERENCES "microcycle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_session" ADD CONSTRAINT "planned_session_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "routine_template"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_exercise" ADD CONSTRAINT "planned_exercise_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_exercise" ADD CONSTRAINT "planned_exercise_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "planned_session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_exercise" ADD CONSTRAINT "planned_exercise_exerciseTemplateId_fkey" FOREIGN KEY ("exerciseTemplateId") REFERENCES "exercise_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_set" ADD CONSTRAINT "planned_set_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_set" ADD CONSTRAINT "planned_set_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "planned_exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_template" ADD CONSTRAINT "exercise_template_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performed_workout" ADD CONSTRAINT "performed_workout_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performed_exercise" ADD CONSTRAINT "performed_exercise_workoutId_fkey" FOREIGN KEY ("workoutId") REFERENCES "performed_workout"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performed_exercise" ADD CONSTRAINT "performed_exercise_exerciseTemplateId_fkey" FOREIGN KEY ("exerciseTemplateId") REFERENCES "exercise_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performed_set" ADD CONSTRAINT "performed_set_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "performed_exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publication" ADD CONSTRAINT "publication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publication" ADD CONSTRAINT "publication_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "planned_session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sync_outbox" ADD CONSTRAINT "sync_outbox_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sync_cursor" ADD CONSTRAINT "sync_cursor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_link" ADD CONSTRAINT "session_link_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_link" ADD CONSTRAINT "session_link_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "planned_session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_link" ADD CONSTRAINT "session_link_performedWorkoutId_fkey" FOREIGN KEY ("performedWorkoutId") REFERENCES "performed_workout"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation" ADD CONSTRAINT "evaluation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
