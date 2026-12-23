-- Domain
CREATE TABLE public."Domain" (
  id text NOT NULL,
  "domainName" text NOT NULL,
  CONSTRAINT "Domain_pkey" PRIMARY KEY (id)
);

-- Application
CREATE TABLE public."Application" (
  id text NOT NULL,
  name text NOT NULL,
  url text NOT NULL,
  teamslink text NOT NULL,
  email text NOT NULL,
  description text NOT NULL,
  "domainId" text NOT NULL,
  "failureThreshold" integer DEFAULT 2 NOT NULL,
  "awsInstanceId" text,
  "cloudProvider" text DEFAULT 'none'::text NOT NULL,
  "azureResourceId" text,
  CONSTRAINT "Application_pkey" PRIMARY KEY (id)
);

-- Foreign keys
-- Requires public."Domain" to already exist; it is not part of this script.
ALTER TABLE public."Application" ADD CONSTRAINT "Application_domainId_fkey" FOREIGN KEY ("domainId") REFERENCES "Domain"(id) ON UPDATE CASCADE ON DELETE RESTRICT;

-- Application Health
CREATE TABLE public."ApplicationHealth" (
  id text NOT NULL,
  "applicationId" text NOT NULL,
  "responseTime" integer,
  "statusCode" integer,
  status text NOT NULL,
  "lastUpdated" timestamp(3) without time zone NOT NULL,
  "consecutiveFailures" integer DEFAULT 0 NOT NULL,
  CONSTRAINT "ApplicationHealth_pkey" PRIMARY KEY (id)
);

-- Foreign keys
-- Requires public."Application" to already exist; it is not part of this script.
ALTER TABLE public."ApplicationHealth" ADD CONSTRAINT "ApplicationHealth_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Indexes
CREATE UNIQUE INDEX "ApplicationHealth_applicationId_key" ON public."ApplicationHealth" USING btree ("applicationId");


-- Tables
CREATE TABLE public."ApplicationIncident" (
  id text NOT NULL,
  "applicationId" text NOT NULL,
  "startAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "endAt" timestamp(3) without time zone,
  "errorMessage" text,
  status text DEFAULT 'DOWN'::text NOT NULL,
  CONSTRAINT "ApplicationIncident_pkey" PRIMARY KEY (id)
);

-- Foreign keys
-- Requires public."Application" to already exist; it is not part of this script.
ALTER TABLE public."ApplicationIncident" ADD CONSTRAINT "ApplicationIncident_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"(id) ON UPDATE CASCADE ON DELETE CASCADE;

-- Indexes
CREATE INDEX "ApplicationIncident_applicationId_startAt_idx" ON public."ApplicationIncident" USING btree ("applicationId", "startAt");


-- Tables
CREATE TABLE public._prisma_migrations (
  id character varying(36) NOT NULL,
  checksum character varying(64) NOT NULL,
  finished_at timestamp with time zone,
  migration_name character varying(255) NOT NULL,
  logs text,
  rolled_back_at timestamp with time zone,
  started_at timestamp with time zone DEFAULT now() NOT NULL,
  applied_steps_count integer DEFAULT 0 NOT NULL,
  CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id)
);






