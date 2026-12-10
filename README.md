# Algérie Télécom – Stock Management System (PFE)

A full-stack Stock Management System built for **Algérie Télécom** as a final-year internship project (PFE). It centralizes telecom equipment and IT inventory management across central warehouses, secondary depots, and regional agencies.

## Tech Stack

- **Backend (`/server`)**: NestJS, TypeScript, Prisma ORM, PostgreSQL, JWT + Passport, bcrypt, Swagger/OpenAPI, PDFKit
- **Frontend (`/client`)**: React, Vite, Tailwind CSS, React Router, Axios, Recharts, Lucide React
- **Infrastructure**: Docker & Docker Compose (PostgreSQL + NestJS API + Nginx-served React SPA)

## Key Features

- **Authentication & RBAC**: JWT login/logout with token revocation and role-based access (`ADMIN`, `GESTIONNAIRE_STOCK`, `MAGASINIER`).
- **Catalog & Serial Tracking**: Product families/subfamilies, minimum & safety stock thresholds, archiving, and serial number lifecycle tracking.
- **Warehouses & Stock**: Multi-warehouse balances, shelf/bin location codes, and automatic out-of-stock / critical threshold alerts.
- **Stock Operations**: Entries, exits (with optional approval workflow), returns, disposals/downgrades, and inter-warehouse transfers (`EN_COURS` → `RECEPTIONNE`).
- **Suppliers & Procurement**: Supplier contacts, replenishment requests, purchase orders (`EN_ATTENTE`, `PARTIELLE`, `COMPLETE`), and partial/full deliveries.
- **Periodic Inventories**: General and category-based physical counts, automatic discrepancy calculation, and admin validation with stock adjustment.
- **Dashboard & PDF Reports**: Stock valuation, movement charts, top consumed items, department consumption, and official-style Algérie Télécom PDF slips & reports.

## Quick Start (Docker)

1. Copy the environment template and set your secrets:
   ```bash
   cp .env.example .env
   ```
2. Build and start all services (`postgres`, `api`, `client`):
   ```bash
   docker compose up -d --build
   ```
3. Seed the initial `ADMIN` account:
   ```bash
   docker compose exec api npx prisma db seed
   ```

## Access URLs

- **Web App**: `http://localhost:8080`
- **Swagger API Docs**: `http://localhost:3000/api/docs`
- **API Healthcheck**: `http://localhost:3000/api/health`
