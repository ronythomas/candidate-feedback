# Job Description Summarizer

A production-ready web app that lets a candidate paste a job description and instantly receive a five-point summary. Built with **Vue 3 + Vite** (frontend) and **Node 20 + Express** (backend), served through an **nginx** reverse proxy, containerised with **Docker Compose**.

---

## Project Structure

```
candidate-feedback/
├── docker-compose.yml
├── .env.example
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf          # nginx: static files + /api proxy
│   ├── package.json
│   ├── vite.config.js      # dev-server proxy → backend:3001
│   ├── index.html
│   └── src/
│       ├── main.js
│       ├── App.vue
│       └── style.css
└── backend/
    ├── Dockerfile
    ├── package.json
    ├── src/
    │   ├── index.js        # Express server
    │   ├── summarizer.js   # coerceToFivePoints + localSummarize
    │   └── hfClient.js     # Hugging Face Inference API call
    └── tests/
        └── summarizer.test.js
```

---

## Publishing to Docker Hub

### Prerequisites
- A [Docker Hub](https://hub.docker.com) account
- Docker Desktop or Docker Engine with BuildKit enabled (`docker buildx` available)

### 1. Log in

```bash
docker login
```

### 2. Build and push

```bash
export DOCKER_USERNAME=yourname   # your Docker Hub username

# Push :latest
./publish.sh

# Push a versioned tag (also tags :latest)
TAG=1.0.0 ./publish.sh

# Or using Make
make publish DOCKER_USERNAME=yourname
make publish DOCKER_USERNAME=yourname TAG=1.0.0
```

This builds multi-platform images (`linux/amd64` + `linux/arm64`) and pushes:
- `docker.io/yourname/candidate-feedback-frontend:latest`
- `docker.io/yourname/candidate-feedback-backend:latest`

### 3. Run from Docker Hub (no source code needed)

```bash
# anyone can pull and run with:
DOCKER_USERNAME=yourname docker compose pull
DOCKER_USERNAME=yourname HF_TOKEN=hf_xxx docker compose up
```

> **Note:** The images are public by default on Docker Hub free tier. Do **not** bake `HF_TOKEN` into the image — it is always passed at runtime via the environment variable.

---

## Quick Start (Docker — recommended)

### 1. Clone and configure

```bash
git clone <repo-url>
cd candidate-feedback
cp .env.example .env
```

### 2. (Optional) Set your Hugging Face token

Open `.env` and add your token:

```
HF_TOKEN=hf_xxxxxxxxxxxxxxxxxxxxxxxx
```

If `HF_TOKEN` is empty the app runs in **local fallback mode** — a heuristic summariser extracts five key sentences directly from the text. No external call is made. A small notice is shown in the UI.

### 3. Build and start

```bash
docker compose up --build
```

The app is available at **http://localhost:8080**.

To run in the background:

```bash
docker compose up --build -d
```

### 4. Stop

```bash
docker compose down
```

---

## Local Development (without Docker)

Open **two terminals**.

### Backend

```bash
cd backend
npm install
# optional: export HF_TOKEN=hf_xxx
npm run dev          # node --watch, listens on port 3001
```

### Frontend

```bash
cd frontend
npm install
npm run dev          # Vite dev server on http://localhost:5173
                     # /api is proxied to localhost:3001
```

---

## Running the Tests

```bash
cd backend
npm install
npm test
```

Vitest runs the unit test suite in `tests/summarizer.test.js`, covering:

- `coerceToFivePoints` — exactly 5 points, bullet stripping, empty/null input, padding
- `localSummarize` — exactly 5 points, short text, long text, null, punctuation
- API error fallback simulation

---

## API Reference

### `POST /api/summarize`

**Request**

```json
{
  "jobDescription": "We are looking for a senior engineer …"
}
```

| Field | Type | Constraints |
|-------|------|-------------|
| `jobDescription` | string | non-empty, max 20 000 chars |

**Response (200 OK)**

```json
{
  "points": [
    "The role requires 5+ years of software engineering experience.",
    "Proficiency in JavaScript and TypeScript is essential.",
    "You will design and maintain cloud-based microservices.",
    "A bachelor's degree in computer science or equivalent is preferred.",
    "Competitive salary, equity, and fully remote work are offered."
  ],
  "fallbackReason": null
}
```

`fallbackReason` is `null` when the Hugging Face API was used successfully, `"no_token"` when `HF_TOKEN` is not configured, or `"api_error"` when the API call failed and the local summariser was used instead.

**Error responses**

| Status | Meaning |
|--------|---------|
| 400 | `jobDescription` missing, empty, or > 20 000 chars |
| 500 | Unexpected server error |

### Sample curl

```bash
curl -s -X POST http://localhost:8080/api/summarize \
  -H "Content-Type: application/json" \
  -d '{"jobDescription":"We are looking for a backend engineer with 3+ years of Node.js experience. The role requires strong knowledge of REST API design, SQL, and Docker. You will collaborate closely with the product team to ship features quickly. A degree in computer science is preferred but not required. We offer remote work, health benefits, and a competitive salary."}' \
  | python3 -m json.tool
```

**Direct to backend (dev)**

```bash
curl -s -X POST http://localhost:3001/api/summarize \
  -H "Content-Type: application/json" \
  -d '{"jobDescription":"Your job description here."}'
```

---

## How the Hugging Face Integration Works

1. The backend reads `HF_TOKEN` from the environment at startup.
2. On each `/api/summarize` request the backend sends the job description (truncated to 3 000 chars for BART's token budget) to the `facebook/bart-large-cnn` model via the [HF Inference API](https://huggingface.co/inference-api).
3. The raw summary text is coerced into exactly five points by `coerceToFivePoints()` — it splits on bullet lines or sentence boundaries and pads with sensible defaults when needed.
4. If the API call fails for any reason the server falls back to `localSummarize()` and sets `fallbackReason: "api_error"` in the response.

**The API token is read only on the server.** The browser never sees it. The nginx `/api/` proxy ensures all requests go through the backend, so the key is protected.

---

## Free Tier Notes

- The Hugging Face Inference API free tier allows a limited number of requests per hour and per day. If you hit the rate limit the app automatically falls back to local summarisation.
- The `facebook/bart-large-cnn` model may take 20–30 seconds to cold-start if it has not been used recently; the request includes `"wait_for_model": true` so the client waits rather than receiving an error.
- **Never expose `HF_TOKEN` in the frontend bundle, in Git, or in public logs.** Keep it server-side and rotate it if it is ever leaked. The backend proxy exists specifically to protect the key.
- For higher throughput or longer inputs consider upgrading to a paid HF Inference Endpoint or swapping the model for one with a larger context window.
