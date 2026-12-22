-- El envío semanal vuelve a ser manual: sobran las columnas del envío automático.
-- AlterTable
ALTER TABLE "program" DROP COLUMN "autoPublish",
DROP COLUMN "autoWeek",
DROP COLUMN "timezone";
