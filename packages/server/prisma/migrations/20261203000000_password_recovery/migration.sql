CREATE TABLE "PasswordRecovery" (
  "userId" INTEGER NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PasswordRecovery_pkey" PRIMARY KEY ("userId")
);
CREATE UNIQUE INDEX "PasswordRecovery_tokenHash_key" ON "PasswordRecovery"("tokenHash");
ALTER TABLE "PasswordRecovery" ADD CONSTRAINT "PasswordRecovery_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "PasswordRecoveryAudit" (
  "id" SERIAL NOT NULL,
  "actorId" INTEGER NOT NULL,
  "userId" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PasswordRecoveryAudit_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PasswordRecoveryAudit_userId_createdAt_idx" ON "PasswordRecoveryAudit"("userId", "createdAt");
ALTER TABLE "PasswordRecoveryAudit" ADD CONSTRAINT "PasswordRecoveryAudit_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PasswordRecoveryAudit" ADD CONSTRAINT "PasswordRecoveryAudit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
