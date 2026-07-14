# LibraTrack — Library Management System

A full-stack Library Management System with:

- **Backend** — Python / Flask REST API, MongoDB (PyMongo)
- **Frontend** — React 18 (Vite), served by Nginx
- **Reverse proxy** — Nginx (bind-mounted config)
- **Containerisation** — separate Dockerfiles, Docker Compose for local dev
- **Production** — AWS ECR + EC2 deployment guide

---

## Project Structure

```
libratrack/
├── backend/
│   ├── app.py              # Flask REST API (MongoDB)
│   ├── wsgi.py             # Gunicorn entry point (runs init_db)
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── main.jsx
│   │   └── App.jsx
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── nginx-frontend.conf # Nginx config embedded in frontend image
│   └── Dockerfile
├── nginx/
│   └── nginx.conf          # Reverse proxy config (bind-mounted on EC2)
├── docker-compose.yml      # Local development (includes MongoDB container)
├── docker-compose.prod.yml # EC2 production (pulls images from ECR)
├── .env.example
└── README.md
```

---

## Quick Start — Local Development

### Prerequisites
- Docker ≥ 24 and Docker Compose v2
- Node 20+ (only needed if running the frontend outside Docker)

### 1. Configure environment

```bash
cp .env.example .env
# Edit .env — defaults work for local dev without changes
```

### 2. Build and start all services

```bash
docker compose up --build
```

This starts:
| Container | Exposes |
|---|---|
| `libratrack-mongo` | internal 27017 |
| `libratrack-backend` | internal 5000 |
| `libratrack-frontend` | internal 80 |
| `libratrack-nginx` | **host port 80** |

Open **http://localhost** in your browser.

### 3. Stop

```bash
docker compose down          # keep mongo data
docker compose down -v       # also remove mongo volume
```

---

## Running Services Individually (without Docker)

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

export MONGO_URI="mongodb://localhost:27017"
export MONGO_DB="libratrack"
python app.py          # dev server on :5000
```

### Frontend

```bash
cd frontend
npm install
npm run dev            # Vite dev server on :5173, proxies /api → :5000
```

---

## AWS Deployment (ECR + EC2)

### Step 1 — Create ECR repositories (run once)

```bash
export AWS_REGION=ap-south-1
export ECR_REGISTRY=<account-id>.dkr.ecr.$AWS_REGION.amazonaws.com

aws ecr create-repository --repository-name libratrack/backend  --region $AWS_REGION
aws ecr create-repository --repository-name libratrack/frontend --region $AWS_REGION
```

### Step 2 — Build and push images

```bash
# Authenticate Docker to ECR
aws ecr get-login-password --region $AWS_REGION \
  | docker login --username AWS --password-stdin $ECR_REGISTRY

# Backend
docker build -t $ECR_REGISTRY/libratrack/backend:latest ./backend
docker push      $ECR_REGISTRY/libratrack/backend:latest

# Frontend
docker build -t $ECR_REGISTRY/libratrack/frontend:latest ./frontend
docker push      $ECR_REGISTRY/libratrack/frontend:latest
```

### Step 3 — Prepare the EC2 instance

```bash
# On your local machine — copy required files to EC2
scp docker-compose.prod.yml  ec2-user@<EC2_IP>:~/libratrack/
scp .env                     ec2-user@<EC2_IP>:~/libratrack/
scp -r nginx/                ec2-user@<EC2_IP>:~/libratrack/
```

On the EC2 instance:

```bash
# Install Docker + Compose (Amazon Linux 2023)
sudo yum update -y
sudo yum install -y docker
sudo systemctl enable --now docker
sudo usermod -aG docker ec2-user

# Docker Compose v2 plugin
sudo mkdir -p /usr/local/lib/docker/cli-plugins
sudo curl -SL https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64 \
     -o /usr/local/lib/docker/cli-plugins/docker-compose
sudo chmod +x /usr/local/lib/docker/cli-plugins/docker-compose
```

### Step 4 — Configure .env on EC2

Edit `~/libratrack/.env` and set:

```env
MONGO_URI=mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/libratrack
# or your self-hosted MongoDB / DocumentDB connection string

BACKEND_IMAGE=<account-id>.dkr.ecr.ap-south-1.amazonaws.com/libratrack/backend:latest
FRONTEND_IMAGE=<account-id>.dkr.ecr.ap-south-1.amazonaws.com/libratrack/frontend:latest
ALLOWED_ORIGINS=http://<EC2_PUBLIC_IP>
```

### Step 5 — Pull and run on EC2

```bash
cd ~/libratrack

# Authenticate to ECR from EC2
aws ecr get-login-password --region ap-south-1 \
  | docker login --username AWS --password-stdin <account-id>.dkr.ecr.ap-south-1.amazonaws.com

# Pull latest images and start
docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d
```

### Step 6 — Open EC2 Security Group

Add an inbound rule for **port 80 (HTTP)** from `0.0.0.0/0` (or your IP range).

Access the app at `http://<EC2_PUBLIC_IP>`.

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Health check (pings MongoDB) |
| GET | `/api/stats` | Dashboard statistics |
| GET | `/api/books?q=` | List / search books |
| POST | `/api/books` | Add a book |
| DELETE | `/api/books/:id` | Delete a book |
| GET | `/api/members` | List members |
| POST | `/api/members` | Register a member |
| DELETE | `/api/members/:id` | Remove a member |
| GET | `/api/borrows` | List borrow records |
| POST | `/api/borrow` | Issue a book |
| POST | `/api/return/:id` | Return a book |

---

## Summary of Changes

### 1. Database — SQLite → MongoDB

| Before | After |
|---|---|
| `sqlite3` / `SQLAlchemy` | `pymongo 4.7` |
| `DB_PATH` env var pointing to a `.db` file | `MONGO_URI` + `MONGO_DB` env vars |
| Integer auto-increment PKs | MongoDB `ObjectId` strings |
| SQL JOINs for borrows | MongoDB aggregation pipeline (`$lookup`) |
| `sqlite3.IntegrityError` | `pymongo.errors.DuplicateKeyError` |
| Schema defined via `CREATE TABLE` | Indexes created in `init_db()` (unique on `isbn`, `email`) |

All CRUD routes were rewritten to use `pymongo` collection methods (`find`, `insert_one`, `update_one`, `delete_one`, `aggregate`). IDs are now MongoDB `ObjectId` strings serialised as `"id"` in JSON responses.

### 2. Separated Frontend and Backend

| Before | After |
|---|---|
| Flask served the HTML template via `render_template_string` | `render_template_string` and the inline `HTML` constant removed entirely |
| Frontend and backend in one `app.py` | Independent `backend/` and `frontend/` directories |
| No CORS headers | `flask-cors` added; `ALLOWED_ORIGINS` env var controls allowed origins |
| Frontend fetched `/api/…` relative to the same Flask server | Frontend uses `VITE_API_URL` env var (empty = relative, handled by Nginx proxy) |

### 3. Containerisation

| Before | After |
|---|---|
| Single `Dockerfile` mixing frontend and backend concepts | `backend/Dockerfile` — Python 3.12-slim + Gunicorn |
| | `frontend/Dockerfile` — Node 20 build stage → Nginx 1.27 serve stage |
| Docker Compose used a custom nginx image with a baked-in config | Nginx uses the official `nginx:1.27-alpine` image with a **bind-mounted** `nginx.conf` |
| SQLite volume | MongoDB container with a named volume (`mongo-data`) |

### 4. AWS Deployment

- `docker-compose.prod.yml` added — references pre-built ECR images, no `build:` keys, bind-mounts `nginx.conf`.
- Step-by-step ECR push + EC2 pull workflow documented in this README.
- `BACKEND_IMAGE` / `FRONTEND_IMAGE` variables make the compose file reusable across environments.

### 5. Production Best Practices

- All secrets (`MONGO_URI`, `MONGO_ROOT_PASS`, etc.) are read from environment variables — never hard-coded.
- Gunicorn is started via `wsgi.py` (not `app.py` directly) so `init_db()` runs in the master process before workers fork.
- Frontend Nginx config (`nginx-frontend.conf`) adds `Cache-Control: no-store` on `index.html` to prevent stale SPA shells.
- `.gitignore` excludes `.env`, `__pycache__`, `node_modules`, and build artefacts.
- `requirements.txt` pins exact versions for reproducible builds.
#   l i b r a r y _ m a n a g m e n t _ s y s t e m  
 