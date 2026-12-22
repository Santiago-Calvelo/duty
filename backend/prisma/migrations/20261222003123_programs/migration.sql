-- DropForeignKey
ALTER TABLE "planned_exercise" DROP CONSTRAINT "planned_exercise_exerciseTemplateId_fkey";

-- AlterTable
ALTER TABLE "mesocycle" ADD COLUMN     "progression" JSONB;

-- AlterTable
ALTER TABLE "planned_exercise" ADD COLUMN     "restSeconds" INTEGER,
ADD COLUMN     "supersetId" INTEGER;

-- AlterTable
ALTER TABLE "planned_set" ADD COLUMN     "customMetric" DOUBLE PRECISION,
ADD COLUMN     "distanceMeters" DOUBLE PRECISION,
ADD COLUMN     "durationSeconds" INTEGER;

-- AlterTable
ALTER TABLE "program" ADD COLUMN     "autoPublish" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "autoWeek" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "timezone" TEXT NOT NULL DEFAULT 'UTC';

-- AlterTable
ALTER TABLE "routine_template" ADD COLUMN     "hevyRoutineId" TEXT,
ADD COLUMN     "programId" UUID;

-- AddForeignKey
ALTER TABLE "routine_template" ADD CONSTRAINT "routine_template_programId_fkey" FOREIGN KEY ("programId") REFERENCES "program"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_exercise" ADD CONSTRAINT "planned_exercise_exerciseTemplateId_fkey" FOREIGN KEY ("exerciseTemplateId") REFERENCES "exercise_template"("id") ON DELETE NO ACTION ON UPDATE CASCADE;
