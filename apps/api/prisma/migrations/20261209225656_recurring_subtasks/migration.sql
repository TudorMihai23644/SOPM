-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "next_spawned" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "recurrence" VARCHAR(10),
ADD COLUMN     "series_id" UUID;

-- CreateTable
CREATE TABLE "subtasks" (
    "id" UUID NOT NULL,
    "task_id" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,

    CONSTRAINT "subtasks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "subtasks_task_id_position_idx" ON "subtasks"("task_id", "position");

-- CreateIndex
CREATE INDEX "tasks_recurrence_next_spawned_status_idx" ON "tasks"("recurrence", "next_spawned", "status");

-- AddForeignKey
ALTER TABLE "subtasks" ADD CONSTRAINT "subtasks_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
