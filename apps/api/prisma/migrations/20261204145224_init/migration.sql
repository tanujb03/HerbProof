-- CreateTable
CREATE TABLE "code_counter" (
    "prefix" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "code_counter_pkey" PRIMARY KEY ("prefix","year")
);
