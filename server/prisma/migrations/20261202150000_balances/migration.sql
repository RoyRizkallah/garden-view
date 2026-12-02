-- What each home still has to pay, published by building management every week.
CREATE TABLE "Balance" (
    "unitId" TEXT NOT NULL,
    "maintenance" DOUBLE PRECISION NOT NULL,
    "fuel" DOUBLE PRECISION NOT NULL,
    "fuelAdditional" DOUBLE PRECISION NOT NULL,
    "fuelAdvance" DOUBLE PRECISION NOT NULL,
    "asOf" TIMESTAMP(3) NOT NULL,
    "publishedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Balance_pkey" PRIMARY KEY ("unitId")
);

ALTER TABLE "Balance" ADD CONSTRAINT "Balance_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
