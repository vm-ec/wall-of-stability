# Wall of Stability

Wall of Stability is an operations dashboard for monitoring registered applications and services. The React UI presents application health, incidents, domains, onboarding, and optional AWS/Azure infrastructure metrics. An Express API stores application and health data in PostgreSQL and integrates with cloud monitoring services.

## Features

- Application overview with health status, response times, ownership, domain, and latest update.
- Application details with health and incident history.
- Application onboarding and editing, including configurable health-check thresholds.
- Domain management for organizing applications.
- Scheduled health checks and incident tracking.
- Optional AWS EC2 health and CloudWatch metrics.
- Optional Azure virtual machine and Azure Monitor metrics.
- Microsoft Entra ID sign-in in the UI.
- Light and dark themes, responsive layouts, and grid/table application views.
- OpenAPI documentation served by the API.

## Tech Stack

### UI

| Technology | Purpose |
| --- | --- |
| React 19 | User interface |
| TypeScript 5.9 | Type safety |
| Vite 7 | Development server and production bundler |
| Redux Toolkit / RTK Query | UI state and API requests |
| React Router 7 | Client-side routing |
| Microsoft Authentication Library (MSAL) | Entra ID sign-in |
| Tailwind CSS 4 | Styling |
| Vitest and Testing Library | UI tests |

### API

| Technology | Purpose |
| --- | --- |
| Node.js and TypeScript | API runtime |
| Express 5 | REST API |
| Prisma | PostgreSQL data access and migrations |
| AWS SDK | EC2 and CloudWatch integrations |
| Azure Identity | Azure credential handling |
| node-cron | Scheduled health checks |
| Swagger UI | OpenAPI documentation |

## Project Structure

```text
wall-of-stability/
├── API/
│   ├── prisma/                 # Database schema and migrations
│   └── src/
│       ├── controllers/        # Application, domain, and health handlers
│       ├── jobs/               # Scheduled health checks and alerting
│       ├── modules/
│       │   ├── aws/            # EC2 and CloudWatch endpoints
│       │   └── azure/          # Azure VM and Monitor endpoints
│       ├── routes/             # Application and domain routes
│       ├── config/             # OpenAPI specification
│       └── app.ts              # Express application entry point
├── UI/
│   ├── public/                 # Static assets
│   └── src/
│       ├── api/                # RTK Query API client and base URL
│       ├── components/         # Shared UI components
│       ├── pages/OpsIntel/     # Dashboard, applications, domains, onboarding
│       ├── redux/              # Store and shared application state
│       ├── auth.config.ts      # Entra ID/MSAL configuration
│       └── App.tsx             # UI routes and application entry
└── README.md
```

## Prerequisites

- Node.js 24 or later
- npm 10 or later
- PostgreSQL
- Optional cloud credentials for AWS or Azure metrics
- Optional Microsoft Entra ID SPA registration for UI sign-in

## Installation and Local Development

The UI and API are separate Node projects. Install dependencies and run each in its own terminal.

### 1. Configure and start the API

```powershell
cd API
npm install
```

Create `API/.env` with your local PostgreSQL connection and API port:

```dotenv
PORT=3000
DATABASE_URI=postgresql://<user>:<password>@localhost:5432/wall_of_stability?schema=public
```

Apply database migrations and generate the Prisma client:

```powershell
npx prisma generate
npx prisma migrate deploy
```

Start the API in development mode:

```powershell
npm run dev
```

The API listens on the port in `PORT`; the local UI configuration uses `http://localhost:3000`.

### 2. Configure and start the UI

In another terminal:

```powershell
cd UI
npm install
Copy-Item .env.example .env
```

Edit `UI/.env` for your setup. At minimum, configure `VITE_API_URL`. For Microsoft Entra ID sign-in, set the SPA app registration's client ID and tenant ID. Then start Vite:

```powershell
npm run dev
```

Open the URL printed by Vite (by default, `http://localhost:5173`). Add that origin as a redirect URI in the Entra ID SPA registration.

## Configuration

### UI environment

`UI/.env.example` documents the frontend settings:

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | API base URL, including `/api` (local default: `http://localhost:3000/api`) |
| `VITE_AZURE_CLIENT_ID` | Public client ID for the Entra ID SPA registration |
| `VITE_AZURE_TENANT_ID` | Entra ID tenant/directory ID; may be omitted to use the `common` authority |

Vite embeds `VITE_` variables in the browser bundle. They are public configuration, not secrets. Never put passwords, client secrets, database credentials, or cloud access keys in the UI environment.

### API environment and cloud credentials

The API loads `API/.env` with dotenv. Keep this file local and do not commit credentials.

| Variable | Purpose |
| --- | --- |
| `PORT` | Port for the Express API |
| `DATABASE_URI` | PostgreSQL connection string used by Prisma |
| `AWS_LOG_GROUP_NAME` | Optional CloudWatch Logs group name; defaults to `api.log` |
| `AZURE_TENANT_ID` | Tenant for local Azure service-principal authentication |
| `AZURE_CLIENT_ID` | Client ID for local Azure service-principal authentication |
| `AZURE_CLIENT_SECRET` | Client secret for local Azure service-principal authentication |

For Azure deployments, use a managed identity or another supported `DefaultAzureCredential` source instead of storing a client secret where possible. The identity needs permission to read the configured VM and its metrics. For AWS, provide credentials through the AWS SDK's standard credential chain (for example, an IAM role in a deployed environment). Cloud credentials belong only on the API side.

AWS/Azure resource IDs are application data entered during onboarding; they are not environment-wide credentials.

## API Endpoints

All routes below are prefixed with `/api`.

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/applications/application` | List applications |
| POST | `/applications/application` | Create an application |
| GET | `/applications/healthSnapshot` | Get current health snapshot |
| GET | `/applications/healthSnapshotStatic` | Get stored health records |
| GET | `/applications/application/:id` | Get an application |
| PUT | `/applications/application/:id` | Update an application |
| DELETE | `/applications/application/:id` | Delete an application |
| GET | `/applications/application/:id/incidents?days=30` | Get an application's incident history |
| GET | `/domains/domain` | List domains |
| POST | `/domains/domain` | Create a domain |
| GET | `/domains/domain/:id` | Get a domain |
| PUT | `/domains/domain/:id` | Update a domain |
| DELETE | `/domains/domain/:id` | Delete a domain |
| GET | `/aws/application/:instanceId` | Get AWS EC2 application health |
| GET | `/aws/application/:instanceId/metrics` | Get AWS EC2 metrics |
| GET | `/azure/application/metrics?resourceId=<azure-resource-id>` | Get Azure VM metrics |

The API also serves its OpenAPI documentation at `/api-docs` and `/api/docs`, and the OpenAPI JSON at `/api/openapi.json`.

## Development Commands

Run commands from the corresponding project directory.

### UI (`UI/`)

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite development server |
| `npm run build` | Type-check and create the production build in `dist/` |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |
| `npm run test -- --run` | Run UI tests once |
| `npm run storybook` | Start Storybook |

### API (`API/`)

| Command | Description |
| --- | --- |
| `npm run dev` | Start the API with watch mode |
| `npm start` | Start the API |
| `npm run typecheck` | Run the TypeScript compiler without emitting files |
| `npx prisma migrate deploy` | Apply pending database migrations |

