-- CreateTable
CREATE TABLE "activity_answer" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "activityId" TEXT NOT NULL,
    "answer" JSONB NOT NULL,
    "correct" BOOLEAN NOT NULL,
    "answeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_answer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "activity_answer_userId_activityId_idx" ON "activity_answer"("userId", "activityId");

-- AddForeignKey
ALTER TABLE "activity_answer" ADD CONSTRAINT "activity_answer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_answer" ADD CONSTRAINT "activity_answer_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "activity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
