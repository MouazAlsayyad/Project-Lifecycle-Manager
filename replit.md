# Vision - Project Lifecycle Management Platform

## Overview
Vision is a comprehensive project lifecycle management platform built with a Stripe-inspired UI design. It manages the complete project lifecycle from initial client agreements (deals) through project execution and financial tracking, with features like price locking, supplier management, and resource allocation. Includes a customer portal where clients can log in to view their projects and milestones without seeing financial data.

## Tech Stack
- **Frontend**: React + TypeScript, TanStack Query, wouter, shadcn/ui, Tailwind CSS
- **Backend**: Express.js + TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **Auth**: express-session + connect-pg-simple (session-based auth stored in PostgreSQL)
- **Fonts**: Inter (sans), JetBrains Mono (mono)

## Project Structure
```
client/src/
  pages/          - All page components
    login.tsx     - Login page (shared by all users)
    dashboard.tsx - Main dashboard with metrics, activity, projects
    deals.tsx     - Deals listing with status filters
    deal-detail.tsx - Deal detail with items, milestones, approval
    projects.tsx  - Projects listing
    project-detail.tsx - Project detail with locked budget tracking
    clients.tsx   - Client CRUD management
    price-list.tsx - Master Price List with supplier pricing
    employees.tsx - Employee management with allocations
    settings.tsx  - Company settings
    user-management.tsx - User CRUD with roles
    customer-projects.tsx - Customer portal: project list (no financial data)
    customer-project-detail.tsx - Customer portal: project detail with milestones
  components/
    app-sidebar.tsx   - Navigation sidebar (internal users only)
    theme-provider.tsx - Dark/light theme management
    theme-toggle.tsx  - Theme toggle button
    ui/           - shadcn UI components
  lib/
    queryClient.ts - TanStack Query + apiRequest helper
  hooks/
    use-auth.tsx  - Auth context provider + useAuth hook
    use-toast.ts  - Toast notifications

server/
  index.ts        - Express server setup + session middleware
  routes.ts       - All API routes + seed data + auth routes
  storage.ts      - Database storage layer (Drizzle ORM)
  vite.ts         - Vite dev server

shared/
  schema.ts       - Database schema (Drizzle) + Zod validation schemas
```

## Authentication & Authorization
- **Session-based auth** using express-session with PostgreSQL session store (connect-pg-simple)
- **Password security**: Passwords hashed with bcrypt (cost factor 10). Login uses `bcrypt.compare()`. Auto-migration hashes any legacy plain-text passwords on server startup.
- **Roles**: admin, pm, team_member, viewer (internal), customer (external)
- **Customer users** have a `clientId` foreign key linking them to a client record
- **Middleware**: `requireAuth` (any authenticated user), `requireInternalUser` (blocks customer role)
- **Login**: POST `/api/auth/login` with username/password
- **Logout**: POST `/api/auth/logout`
- **Session check**: GET `/api/auth/me`

### Test Accounts
- Internal: `admin` / `admin123` (admin role)
- Internal: `sarah.pm` / `pass123` (pm role)
- Customer: `acme.client` / `client123` (linked to Acme Corporation)
- Customer: `global.client` / `client123` (linked to Global Enterprises)

### Frontend Routing
- Unauthenticated users see the login page
- Internal users (admin/pm/team_member/viewer) see the full admin interface with sidebar
- Customer users see a simplified portal at `/portal` with their projects and milestones
- Customer portal strips all financial data (totalBudget, actualSpent not shown)

## Database Tables
- users (with clientId FK to clients for customer users), clients, items, suppliers, item_supplier_prices, price_history
- deals, deal_items, deal_milestones
- projects, project_items, project_milestones
- employees, allocations, activities, company_settings

## Key Features
1. **Master Price List** - Items with categories, supplier-specific pricing, price history
2. **Deals (Agreements)** - CRUD, item selection, milestone definition, status workflow
3. **Price Lock Mechanism** - Freezes prices when deal is approved
4. **Auto Project Creation** - Projects created automatically from approved deals
5. **Budget Tracking** - Locked vs current market price comparison
6. **Employee Allocation** - Multi-project allocation with capacity tracking, assignment from project detail page
7. **Dashboard** - Key metrics, activity feed, project overview
8. **User Management** - User CRUD with roles (admin, pm, team_member, viewer), role-based filtering
9. **Project Status Lifecycle** - Status transitions: active <-> on_hold <-> completed with action buttons
10. **Date Formatting** - Consistent human-readable date display (e.g., "Jan 15, 2026") via formatDate utility
11. **Customer Portal** - Customer login, view projects and milestones without financial information

## API Routes
All prefixed with `/api/`:

### Auth Routes
- `/auth/login` - POST (login with username/password)
- `/auth/logout` - POST (destroy session)
- `/auth/me` - GET (current user info)

### Customer Routes (require customer role)
- `/customer/projects` - GET (customer's projects, no financial data)
- `/customer/projects/:id` - GET (single project detail, no financial data)
- `/customer/projects/:id/milestones` - GET (project milestones)

### Internal Routes
- `/users` - CRUD (GET, POST, PATCH /:id, DELETE /:id)
- `/clients` - CRUD
- `/items` - CRUD + `/items/:id/supplier-prices` + `/items/:id/price-history`
- `/suppliers` - CRUD
- `/deals` - CRUD + `/deals/:id/items` + `/deals/:id/milestones` + `/deals/:id/approve`
- `/projects` - CRUD + PATCH /:id (status) + `/projects/:id/items` + `/projects/:id/milestones` + `/projects/:id/allocations`
- `/employees` - CRUD + `/employees/:id/allocations`
- `/allocations` - CRUD (POST, PATCH /:id, DELETE /:id)
- `/activities` - GET (with limit) + POST
- `/company-settings` - GET + POST (upsert)
- `/dashboard/stats` - Dashboard metrics

## Currency
Default currency is USD (US Dollar).

## Recent Changes (Feb 2026)
- Added customer authentication system with express-session and PostgreSQL session store
- Created customer portal with project list and project detail pages (no financial data)
- Added auth context (AuthProvider/useAuth) and login page
- Customer users linked to clients via clientId foreign key
- Route guards separate customer vs internal user views
- Changed currency from AED to USD throughout the application
- Added user management with role-based access (admin, pm, team_member, viewer)
- Enabled employee assignment to projects from project detail page Team tab
- Added project status lifecycle management (active/on_hold/completed)
- Created formatDate utility for consistent date display across all pages
- All forms use native HTML date inputs (type="date") for date selection
