-- CreateTable
CREATE TABLE "raids" (
    "id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "week_start" VARCHAR(10) NOT NULL,
    "max_hp" INTEGER NOT NULL,
    "damage" INTEGER NOT NULL DEFAULT 0,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "defeated_at" TIMESTAMP(3),

    CONSTRAINT "raids_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "raid_contributions" (
    "raid_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "damage" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "raid_contributions_pkey" PRIMARY KEY ("raid_id","user_id")
);

-- CreateTable
CREATE TABLE "raid_rewards" (
    "raid_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "coins" INTEGER NOT NULL,
    "item_id" VARCHAR(40),
    "paid_at" TIMESTAMP(3),

    CONSTRAINT "raid_rewards_pkey" PRIMARY KEY ("raid_id","user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "raids_team_id_week_start_key" ON "raids"("team_id", "week_start");

-- CreateIndex
CREATE INDEX "raid_rewards_paid_at_idx" ON "raid_rewards"("paid_at");

-- AddForeignKey
ALTER TABLE "raids" ADD CONSTRAINT "raids_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raid_contributions" ADD CONSTRAINT "raid_contributions_raid_id_fkey" FOREIGN KEY ("raid_id") REFERENCES "raids"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raid_contributions" ADD CONSTRAINT "raid_contributions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raid_rewards" ADD CONSTRAINT "raid_rewards_raid_id_fkey" FOREIGN KEY ("raid_id") REFERENCES "raids"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raid_rewards" ADD CONSTRAINT "raid_rewards_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
