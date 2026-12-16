# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

### Frontend (React/Vite)
```bash
# Navigate to React directory
cd react/

# Install dependencies
npm install

# Run development server (port 5173)
npm run dev

# Build for production
npm run build

# Run linting
npm run lint

# Preview production build
npm run preview
```

### Backend (FastAPI)
```bash
# The backend runs via Docker, see Docker commands below
```

### Docker Commands
```bash
# Start all services (React, FastAPI, PostgreSQL, Matomo)
docker-compose up -d

# Build and start for production
docker compose -f docker-compose.yml -f docker-compose.prod.yml build
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d

# Deploy script (pulls latest code and optionally restarts services)
./deploy.sh

# View logs
docker-compose logs -f [service-name]  # e.g., fastapi, react, db
```

### Database Management
```bash
# Generate new Alembic migration
./generate_migration.sh

# Create an admin account (prompts for the password)
docker compose exec fastapi python create_admin.py admin@example.org "Name"

# Dev/test only: category tree + two fictional sample offers (refuses on a filled DB)
docker compose exec fastapi python seed_data.py

# Backup / restore (see README for version upgrades)
docker compose exec -T db pg_dump -U gesa -d gesa_db > backup.sql
docker compose exec -T db psql -U gesa -d gesa_db < backup.sql
```

## Architecture Overview

### Stack
- **Frontend**: React 18 with Vite, Tailwind CSS, Material-UI, React Router v6
- **Backend**: FastAPI with SQLAlchemy ORM, Alembic migrations
- **Database**: PostgreSQL 13
- **Analytics**: Matomo (self-hosted), served at `/matomo/` through `react/nginx.conf`;
  its reverse-proxy settings live in `matomo/common.config.ini.php`
- **Deployment**: Docker Compose, Nginx (production)

### Project Structure

#### Frontend Architecture
The React app follows a standard component-based architecture:
- **Pages** (`react/src/pages/`): Full page components mapped to routes
- **Components** (`react/src/components/`): Reusable UI components
- **API Integration** (`react/src/Api.js`): Centralized API calls to backend
- **Routing** (`react/src/main.jsx`): React Router configuration with public and admin routes

Key pages:
- Home page with category navigation
- Category browsing with hierarchical structure
- Offer detail pages
- Search functionality
- Admin panel for content management
- Public offer submission/editing

#### Backend Architecture
FastAPI application with:
- **Main API** (`fastapi/app/main.py`): Core API endpoints for offers, categories, search
- **Models** (`fastapi/app/models.py`): SQLAlchemy ORM models
- **User Management** (`fastapi/app/user.py`): Authentication and user endpoints
- **Database migrations** (`fastapi/app/alembic/`): Version-controlled schema changes

Key features:
- JWT-based authentication
- Role-based access control (permission levels)
- Email notifications for offer submissions
- Geolocation support for offers
- Search history tracking

### Data Models

#### Core Entities
1. **Offers** (app_offer): Service/resource listings with location, contact info, categories
2. **Categories** (app_category): Hierarchical categorization system
3. **Users** (app_user): Admin users with permission levels
4. **Edit History** (app_edit): Tracks all offer modifications
5. **Deletion Requests** (app_deletion_request): User-submitted deletion requests
6. **Offer Sources** (app_offer_source): Checkable URLs per offer, used by the automated
   data check. Internal metadata, the public `website` / `information_source` columns on
   app_offer remain the displayed values.
7. **Data Check** (app_check_run, app_check_item, app_field_flag, app_ai_usage,
   app_ai_setting): Automated source verification, its findings and its cost accounting.

#### Key Relationships
- Offers can belong to multiple categories (many-to-many)
- Categories support parent-child hierarchy
- All edits are tracked with timestamps and user attribution

### Authentication Flow
- JWT tokens for API authentication
- Protected admin routes require valid token
- Public routes for viewing and submitting offers
- Email confirmation for external offer submissions

### Automated Data Check
Two stages, run by `fastapi/app/check_worker.py` (mirrors `email_worker.py`):
- **Stage 0** (`checker/fetcher.py`): free, liveness, redirects, content hashing.
  Unchanged pages are skipped, so repeat runs cost nothing.
- **Stage 1** (`checker/verify.py`): billed, anchored field comparison against the
  offer's own sources. Only evidence-backed contradictions become flags;
  `not_mentioned` never does.

There is deliberately no free-search stage. The model only ever sees text fetched
from the offer's own source URLs, so every finding carries a quote and a URL a
reviewer can check. Deciding "is this the same organisation in another town?" is
left to a human.

Invariants worth preserving:
- Nothing writes to `app_offer`. Findings go to `app_field_flag`; a human promotes them
  into `app_edit`, which still needs approval in "Änderungen Prüfen".
- `app_offer_source` is derived, never edited directly. `sync_offer_sources()` rebuilds
  it from `app_offer.website` plus `app_offer.information_source` (one URL per line),
  so removing a source is an ordinary column change and goes through the same approval.
- Edits created this way use the `datenpruefung@gesa-havelland.de` bot user as
  `created_by`, which stops `approve_edit` from mailing an external submitter.
- LLM calls go through OpenRouter (`checker/openrouter.py`), so the model is swappable
  from the admin UI. 402 pauses a run, 429 is retried, and real spend comes from
  `usage.cost`.
- A page's `content_hash` is committed only after the offer was processed successfully,
  otherwise a failure would mark the page "seen" and it would be skipped forever.

### Environment Configuration
Configuration lives in `.env` (git-ignored); `.env.example` lists every variable.
Secrets are never hardcoded: the JWT signing key is `JWT_SECRET_KEY`.

### Security conventions
- Admin endpoints take `current_user: User = Depends(get_current_user)` and must
  reject `None` / `permission_level < 1` (see `_require_admin` in main.py).
  `get_current_user` returns `None` for anonymous callers instead of raising.
- Public endpoints that return `app_offer` rows pass them through
  `strip_private_offer_fields()` (internal_email, external_name, external_email).
- Python dependencies: edit `fastapi/requirements.in`, regenerate the pinned
  `requirements.txt`.