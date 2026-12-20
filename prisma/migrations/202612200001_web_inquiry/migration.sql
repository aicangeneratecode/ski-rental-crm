CREATE TABLE "WebInquiry" (
  "id" VARCHAR(64) PRIMARY KEY,
  "pickup" VARCHAR(10) NOT NULL,
  "drop" VARCHAR(10) NOT NULL,
  "lang" VARCHAR(2) NOT NULL,
  "total" INTEGER NOT NULL,
  "summary" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "handledAt" TIMESTAMP(3),
  "version" INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX "WebInquiry_handledAt_createdAt_idx" ON "WebInquiry"("handledAt", "createdAt");
