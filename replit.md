# Vision - Project Lifecycle Management Platform

## Overview
Vision is a comprehensive project lifecycle management platform built with a Stripe-inspired UI design. It manages the complete project lifecycle from initial client agreements (deals) through project execution and financial tracking, with features like price locking, supplier management, and resource allocation.

## Tech Stack
- **Frontend**: React + TypeScript, TanStack Query, wouter, shadcn/ui, Tailwind CSS
- **Backend**: Express.js + TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **Fonts**: Inter (sans), JetBrains Mono (mono)

## Project Structure
```
client/src/
  pages/          - All page components
    dashboard.tsx - Main dashboard with metrics, activity, projects
    deals.tsx     - Deals listing with status filters
    deal-detail.tsx - Deal detail with items, milestones, approval
    projects.tsx  - Projects listing
    project-detail.tsx - Project detail with locked budget tracking
    clients.tsx   - Client CRUD management
    price-list.tsx - Master Price List with supplier pricing
    employees.tsx - Employee management with allocations
    settings.tsx  - Company settings
  components/
    app-sidebar.tsx   - Navigation sidebar
    theme-provider.tsx - Dark/light theme management
    theme-toggle.tsx  - Theme toggle button
    ui/           - shadcn UI components
  lib/
    queryClient.ts - TanStack Query + apiRequest helper
  hooks/
    use-toast.ts  - Toast notifications

server/
  index.ts        - Express server setup
  routes.ts       - All API routes + seed data
  storage.ts      - Database storage layer (Drizzle ORM)
  vite.ts         - Vite dev server

shared/
  schema.ts       - Database schema (Drizzle) + Zod validation schemas
```

## Database Tables
- users, clients, items, suppliers, item_supplier_prices, price_history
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

## API Routes
All prefixed with `/api/`:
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
- Changed currency from AED to USD throughout the application
- Added user management with role-based access (admin, pm, team_member, viewer)
- Enabled employee assignment to projects from project detail page Team tab
- Added project status lifecycle management (active/on_hold/completed)
- Created formatDate utility for consistent date display across all pages
- All forms use native HTML date inputs (type="date") for date selection
