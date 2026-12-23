ALTER TABLE "Application"
ALTER COLUMN "cloudProvider" SET DEFAULT 'none';

UPDATE "Application"
SET "cloudProvider" = 'none'
WHERE "awsInstanceId" IS NULL
  AND "azureResourceId" IS NULL;
