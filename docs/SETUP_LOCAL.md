# Setup Lokal

## 1) Jalankan MongoDB
```bash
cd infra
docker compose up -d
```

## 2) Backend
```bash
cd backend
cp .env.example .env
npm install
npm run start:dev
```

API tersedia di `http://localhost:3000/api` dan Swagger di `http://localhost:3000/docs`.

## 3) Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Frontend tersedia di `http://localhost:5173`.
