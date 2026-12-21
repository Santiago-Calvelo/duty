-- CreateTable
CREATE TABLE "hevy_routine" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "hevyId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "folderId" INTEGER,
    "hevyUpdatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "raw" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hevy_routine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "hevy_routine_userId_title_idx" ON "hevy_routine"("userId", "title");

-- CreateIndex
CREATE UNIQUE INDEX "hevy_routine_userId_hevyId_key" ON "hevy_routine"("userId", "hevyId");

-- AddForeignKey
ALTER TABLE "hevy_routine" ADD CONSTRAINT "hevy_routine_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
