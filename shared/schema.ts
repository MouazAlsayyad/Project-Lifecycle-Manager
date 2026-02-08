import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, real, boolean, timestamp, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  name: text("name"),
  email: text("email"),
  role: text("role").default("viewer").notNull(),
  isActive: boolean("is_active").default(true),
  clientId: varchar("client_id").references(() => clients.id),
});

export const insertUserSchema = createInsertSchema(users).omit({ id: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const clients = pgTable("clients", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  contactPerson: text("contact_person"),
  email: text("email"),
  phone: text("phone"),
  address: text("address"),
  trn: text("trn"),
  website: text("website"),
  notes: text("notes"),
});

export const insertClientSchema = createInsertSchema(clients).omit({ id: true });
export type InsertClient = z.infer<typeof insertClientSchema>;
export type Client = typeof clients.$inferSelect;

export const items = pgTable("items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  unit: text("unit").notNull(),
  description: text("description"),
  basePrice: real("base_price").notNull(),
  currency: text("currency").default("USD"),
  taxCategory: text("tax_category").default("taxable"),
  isActive: boolean("is_active").default(true),
});

export const insertItemSchema = createInsertSchema(items).omit({ id: true });
export type InsertItem = z.infer<typeof insertItemSchema>;
export type Item = typeof items.$inferSelect;

export const suppliers = pgTable("suppliers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  contactPerson: text("contact_person"),
  email: text("email"),
  phone: text("phone"),
  address: text("address"),
  website: text("website"),
  notes: text("notes"),
});

export const insertSupplierSchema = createInsertSchema(suppliers).omit({ id: true });
export type InsertSupplier = z.infer<typeof insertSupplierSchema>;
export type Supplier = typeof suppliers.$inferSelect;

export const itemSupplierPrices = pgTable("item_supplier_prices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  itemId: varchar("item_id").notNull().references(() => items.id),
  supplierId: varchar("supplier_id").notNull().references(() => suppliers.id),
  price: real("price").notNull(),
  leadTimeDays: integer("lead_time_days"),
  minOrderQty: integer("min_order_qty"),
  isPreferred: boolean("is_preferred").default(false),
  notes: text("notes"),
});

export const insertItemSupplierPriceSchema = createInsertSchema(itemSupplierPrices).omit({ id: true });
export type InsertItemSupplierPrice = z.infer<typeof insertItemSupplierPriceSchema>;
export type ItemSupplierPrice = typeof itemSupplierPrices.$inferSelect;

export const priceHistory = pgTable("price_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  itemId: varchar("item_id").notNull().references(() => items.id),
  supplierId: varchar("supplier_id").references(() => suppliers.id),
  price: real("price").notNull(),
  effectiveDate: date("effective_date").notNull(),
  reason: text("reason"),
  changedBy: text("changed_by"),
});

export const insertPriceHistorySchema = createInsertSchema(priceHistory).omit({ id: true });
export type InsertPriceHistory = z.infer<typeof insertPriceHistorySchema>;
export type PriceHistory = typeof priceHistory.$inferSelect;

export const deals = pgTable("deals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  clientId: varchar("client_id").notNull().references(() => clients.id),
  description: text("description"),
  status: text("status").default("new").notNull(),
  startDate: date("start_date"),
  duration: text("duration"),
  managedBy: text("managed_by"),
  totalValue: real("total_value"),
  approvedAt: timestamp("approved_at"),
  approvedBy: text("approved_by"),
  priceLockRef: text("price_lock_ref"),
});

export const insertDealSchema = createInsertSchema(deals).omit({ id: true });
export type InsertDeal = z.infer<typeof insertDealSchema>;
export type Deal = typeof deals.$inferSelect;

export const dealItems = pgTable("deal_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  dealId: varchar("deal_id").notNull().references(() => deals.id),
  itemId: varchar("item_id").notNull().references(() => items.id),
  supplierId: varchar("supplier_id").references(() => suppliers.id),
  itemName: text("item_name").notNull(),
  supplierName: text("supplier_name"),
  quantity: real("quantity").notNull(),
  unitPrice: real("unit_price").notNull(),
  unit: text("unit").notNull(),
  subtotal: real("subtotal").notNull(),
});

export const insertDealItemSchema = createInsertSchema(dealItems).omit({ id: true });
export type InsertDealItem = z.infer<typeof insertDealItemSchema>;
export type DealItem = typeof dealItems.$inferSelect;

export const dealMilestones = pgTable("deal_milestones", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  dealId: varchar("deal_id").notNull().references(() => deals.id),
  name: text("name").notNull(),
  description: text("description"),
  percentage: real("percentage"),
  expectedDate: date("expected_date"),
  associatedItems: text("associated_items").array(),
});

export const insertDealMilestoneSchema = createInsertSchema(dealMilestones).omit({ id: true });
export type InsertDealMilestone = z.infer<typeof insertDealMilestoneSchema>;
export type DealMilestone = typeof dealMilestones.$inferSelect;

export const projects = pgTable("projects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  dealId: varchar("deal_id").notNull().references(() => deals.id),
  name: text("name").notNull(),
  clientId: varchar("client_id").notNull().references(() => clients.id),
  status: text("status").default("active").notNull(),
  managedBy: text("managed_by"),
  startDate: date("start_date"),
  endDate: date("end_date"),
  totalBudget: real("total_budget"),
  actualSpent: real("actual_spent").default(0),
});

export const insertProjectSchema = createInsertSchema(projects).omit({ id: true });
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;

export const projectItems = pgTable("project_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => projects.id),
  itemId: varchar("item_id").notNull().references(() => items.id),
  supplierId: varchar("supplier_id").references(() => suppliers.id),
  itemName: text("item_name").notNull(),
  supplierName: text("supplier_name"),
  quantity: real("quantity").notNull(),
  unitPrice: real("unit_price").notNull(),
  unit: text("unit").notNull(),
  lockedSubtotal: real("locked_subtotal").notNull(),
  currentMarketPrice: real("current_market_price"),
  priceLockRef: text("price_lock_ref"),
});

export const insertProjectItemSchema = createInsertSchema(projectItems).omit({ id: true });
export type InsertProjectItem = z.infer<typeof insertProjectItemSchema>;
export type ProjectItem = typeof projectItems.$inferSelect;

export const projectMilestones = pgTable("project_milestones", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => projects.id),
  name: text("name").notNull(),
  description: text("description"),
  percentage: real("percentage"),
  expectedDate: date("expected_date"),
  completedDate: date("completed_date"),
  status: text("status").default("pending").notNull(),
});

export const insertProjectMilestoneSchema = createInsertSchema(projectMilestones).omit({ id: true });
export type InsertProjectMilestone = z.infer<typeof insertProjectMilestoneSchema>;
export type ProjectMilestone = typeof projectMilestones.$inferSelect;

export const employees = pgTable("employees", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  role: text("role").notNull(),
  department: text("department"),
  email: text("email"),
  employmentType: text("employment_type").default("full_time").notNull(),
  monthlySalary: real("monthly_salary").notNull(),
  benefitsOverheadPct: real("benefits_overhead_pct").default(0),
  standardHoursPerMonth: real("standard_hours_per_month").default(160),
  isActive: boolean("is_active").default(true),
});

export const insertEmployeeSchema = createInsertSchema(employees).omit({ id: true });
export type InsertEmployee = z.infer<typeof insertEmployeeSchema>;
export type Employee = typeof employees.$inferSelect;

export const allocations = pgTable("allocations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  employeeId: varchar("employee_id").notNull().references(() => employees.id),
  projectId: varchar("project_id").notNull().references(() => projects.id),
  contributionPct: real("contribution_pct").notNull(),
  roleInProject: text("role_in_project"),
  startDate: date("start_date"),
  endDate: date("end_date"),
  monthlyCost: real("monthly_cost"),
});

export const insertAllocationSchema = createInsertSchema(allocations).omit({ id: true });
export type InsertAllocation = z.infer<typeof insertAllocationSchema>;
export type Allocation = typeof allocations.$inferSelect;

export const activities = pgTable("activities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  type: text("type").notNull(),
  description: text("description"),
  entityType: text("entity_type"),
  entityId: varchar("entity_id"),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  userId: varchar("user_id"),
});

export const insertActivitySchema = createInsertSchema(activities).omit({ id: true, timestamp: true });
export type InsertActivity = z.infer<typeof insertActivitySchema>;
export type Activity = typeof activities.$inferSelect;

export const companySettings = pgTable("company_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  legalName: text("legal_name"),
  tradingName: text("trading_name"),
  trn: text("trn"),
  registrationNumber: text("registration_number"),
  address: text("address"),
  phone: text("phone"),
  email: text("email"),
  website: text("website"),
  logoUrl: text("logo_url"),
});

export const insertCompanySettingsSchema = createInsertSchema(companySettings).omit({ id: true });
export type InsertCompanySettings = z.infer<typeof insertCompanySettingsSchema>;
export type CompanySettings = typeof companySettings.$inferSelect;
