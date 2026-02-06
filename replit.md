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
6. **Employee Allocation** - Multi-project allocation with capacity tracking
7. **Dashboard** - Key metrics, activity feed, project overview

## API Routes
All prefixed with `/api/`:
- `/clients` - CRUD
- `/items` - CRUD + `/items/:id/supplier-prices` + `/items/:id/price-history`
- `/suppliers` - CRUD
- `/deals` - CRUD + `/deals/:id/items` + `/deals/:id/milestones` + `/deals/:id/approve`
- `/projects` - CRUD + `/projects/:id/items` + `/projects/:id/milestones` + `/projects/:id/allocations`
- `/employees` - CRUD + `/employees/:id/allocations`
- `/allocations` - CRUD
- `/activities` - GET (with limit) + POST
- `/company-settings` - GET + POST (upsert)
- `/dashboard/stats` - Dashboard metrics

## Currency
Default currency is AED (UAE Dirham).
