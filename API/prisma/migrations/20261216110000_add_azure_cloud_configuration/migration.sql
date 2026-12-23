ALTER TABLE "Application"
ADD COLUMN "cloudProvider" TEXT NOT NULL DEFAULT 'aws',
ADD COLUMN "azureResourceId" TEXT;
