-- CreateTable
CREATE TABLE "inventory" (
    "user_id" UUID NOT NULL,
    "item_id" VARCHAR(40) NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "equipped_in" VARCHAR(20),
    "acquired_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_pkey" PRIMARY KEY ("user_id","item_id")
);

-- CreateTable
CREATE TABLE "item_uses" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "item_id" VARCHAR(40) NOT NULL,
    "game_day" VARCHAR(10) NOT NULL,
    "used_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "item_uses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "inventory_user_id_equipped_in_key" ON "inventory"("user_id", "equipped_in");

-- CreateIndex
CREATE INDEX "item_uses_user_id_item_id_game_day_idx" ON "item_uses"("user_id", "item_id", "game_day");

-- AddForeignKey
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_uses" ADD CONSTRAINT "item_uses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Cantitatea din inventar e pozitivă.
ALTER TABLE "inventory" ADD CONSTRAINT "inventory_quantity_non_negative" CHECK ("quantity" >= 0);
