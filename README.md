# Restaurant QR Ordering

This repository now uses a clean monorepo structure so frontend apps, shared packages, backend services, and infrastructure are clearly separated.

```text
restaurant-qr-ordering/
├── apps/
│   ├── customer-web/       # Customer QR ordering app
│   └── staff-dashboard/    # Staff operations dashboard
├── backend/                # API server and domain logic
├── database/
│   ├── backups/
│   ├── indexes/
│   ├── migrations/
│   └── seeds/
├── docs/
├── infrastructure/
├── packages/
│   ├── shared-types/
│   └── ui/
├── services/
│   └── api/
├── .gitignore
├── README.md
├── package.json
└── .github/
```

## Why this structure is cleaner

- `apps/` holds user-facing products.
- `backend/` is the primary API and business logic service.
- `packages/` contains reusable code that multiple apps or services can import.
- `services/` is reserved for additional integration or background services.
- `database/` and `infrastructure/` are kept separate from runtime code.

## Local development

From the repo root:

```bash
npm install
npm run dev:customer
npm run dev:staff
npm run dev:api
```

## Notes

- Only `backend` directly talks to the database and external services.
- `apps/*` should consume shared types and reusable UI from `packages/*`.
- Avoid keeping duplicate app folders or legacy frontend shells.
