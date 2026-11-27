-- A login with a temporary password must choose its own before using the portal; sign-ins are recorded.
ALTER TABLE "Account" ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Account" ADD COLUMN "lastLoginAt" TIMESTAMP(3);
