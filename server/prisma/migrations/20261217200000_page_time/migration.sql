-- How long each resident had each portal page open, added up per day; kept for 12 months.
CREATE TABLE "PageTime" (
    "accountId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "page" TEXT NOT NULL,
    "seconds" INTEGER NOT NULL,
    "lastAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PageTime_pkey" PRIMARY KEY ("accountId","day","page")
);

CREATE INDEX "PageTime_day_idx" ON "PageTime"("day");

ALTER TABLE "PageTime" ADD CONSTRAINT "PageTime_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
