# Personal Finance Tracker (Monorepo)

Monorepo untuk aplikasi pencatatan keuangan pribadi dengan:
- `backend/` NestJS + MongoDB
- `frontend/` React + Vite (responsive mobile + dashboard)
- `infra/` docker-compose untuk MongoDB lokal

## Quick Start (local)
1. Jalankan MongoDB lokal via `infra/docker-compose.yml`
2. Setup `.env` backend dari `backend/.env.example`
3. Install dependency di `backend/` dan `frontend/`
4. Jalankan backend lalu frontend

## Status
Implementasi foundation-to-MVP dengan endpoint inti, UI responsive, dashboard, dan forecasting baseline.
