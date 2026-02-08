import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq, desc, sql, and } from "drizzle-orm";
import bcrypt from "bcrypt";
import {
  type User, type InsertUser, users,
  type Client, type InsertClient, clients,
  type Item, type InsertItem, items,
  type Supplier, type InsertSupplier, suppliers,
  type ItemSupplierPrice, type InsertItemSupplierPrice, itemSupplierPrices,
  type PriceHistory, type InsertPriceHistory, priceHistory,
  type Deal, type InsertDeal, deals,
  type DealItem, type InsertDealItem, dealItems,
  type DealMilestone, type InsertDealMilestone, dealMilestones,
  type Project, type InsertProject, projects,
  type ProjectItem, type InsertProjectItem, projectItems,
  type ProjectMilestone, type InsertProjectMilestone, projectMilestones,
  type Employee, type InsertEmployee, employees,
  type Allocation, type InsertAllocation, allocations,
  type Activity, type InsertActivity, activities,
  type CompanySettings, type InsertCompanySettings, companySettings,
} from "@shared/schema";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, user: Partial<InsertUser>): Promise<User>;
  updateUserPasswordDirect(id: string, hashedPassword: string): Promise<void>;
  deleteUser(id: string): Promise<void>;

  getClients(): Promise<Client[]>;
  getClient(id: string): Promise<Client | undefined>;
  createClient(client: InsertClient): Promise<Client>;
  updateClient(id: string, client: Partial<InsertClient>): Promise<Client>;
  deleteClient(id: string): Promise<void>;

  getItems(): Promise<Item[]>;
  getItem(id: string): Promise<Item | undefined>;
  createItem(item: InsertItem): Promise<Item>;
  updateItem(id: string, item: Partial<InsertItem>): Promise<Item>;

  getSuppliers(): Promise<Supplier[]>;
  getSupplier(id: string): Promise<Supplier | undefined>;
  createSupplier(supplier: InsertSupplier): Promise<Supplier>;
  updateSupplier(id: string, supplier: Partial<InsertSupplier>): Promise<Supplier>;

  getItemSupplierPrices(itemId: string): Promise<ItemSupplierPrice[]>;
  createItemSupplierPrice(price: InsertItemSupplierPrice): Promise<ItemSupplierPrice>;
  updateItemSupplierPrice(id: string, price: Partial<InsertItemSupplierPrice>): Promise<ItemSupplierPrice>;
  deleteItemSupplierPrice(id: string): Promise<void>;

  getPriceHistory(itemId: string): Promise<PriceHistory[]>;
  createPriceHistory(history: InsertPriceHistory): Promise<PriceHistory>;

  getDeals(): Promise<Deal[]>;
  getDeal(id: string): Promise<Deal | undefined>;
  createDeal(deal: InsertDeal): Promise<Deal>;
  updateDeal(id: string, deal: Partial<InsertDeal>): Promise<Deal>;

  getDealItems(dealId: string): Promise<DealItem[]>;
  createDealItem(item: InsertDealItem): Promise<DealItem>;
  deleteDealItem(id: string): Promise<void>;

  getDealMilestones(dealId: string): Promise<DealMilestone[]>;
  createDealMilestone(milestone: InsertDealMilestone): Promise<DealMilestone>;
  updateDealMilestone(id: string, milestone: Partial<InsertDealMilestone>): Promise<DealMilestone>;
  deleteDealMilestone(id: string): Promise<void>;

  getProjects(): Promise<Project[]>;
  getProject(id: string): Promise<Project | undefined>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: string, project: Partial<InsertProject>): Promise<Project>;

  getProjectItems(projectId: string): Promise<ProjectItem[]>;
  createProjectItem(item: InsertProjectItem): Promise<ProjectItem>;
  updateProjectItem(id: string, item: Partial<InsertProjectItem>): Promise<ProjectItem>;

  getProjectMilestones(projectId: string): Promise<ProjectMilestone[]>;
  createProjectMilestone(milestone: InsertProjectMilestone): Promise<ProjectMilestone>;
  updateProjectMilestone(id: string, milestone: Partial<InsertProjectMilestone>): Promise<ProjectMilestone>;

  getEmployees(): Promise<Employee[]>;
  getEmployee(id: string): Promise<Employee | undefined>;
  createEmployee(employee: InsertEmployee): Promise<Employee>;
  updateEmployee(id: string, employee: Partial<InsertEmployee>): Promise<Employee>;

  getAllocations(projectId?: string): Promise<Allocation[]>;
  getEmployeeAllocations(employeeId: string): Promise<Allocation[]>;
  createAllocation(allocation: InsertAllocation): Promise<Allocation>;
  updateAllocation(id: string, allocation: Partial<InsertAllocation>): Promise<Allocation>;
  deleteAllocation(id: string): Promise<void>;

  getActivities(limit?: number): Promise<Activity[]>;
  createActivity(activity: InsertActivity): Promise<Activity>;

  getCompanySettings(): Promise<CompanySettings | undefined>;
  upsertCompanySettings(settings: InsertCompanySettings): Promise<CompanySettings>;

  getDashboardStats(): Promise<{ activeProjects: number; totalRevenue: number; overdueMilestones: number }>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getUsers(): Promise<User[]> {
    return db.select().from(users);
  }

  async createUser(user: InsertUser): Promise<User> {
    const hashedPassword = await bcrypt.hash(user.password, 10);
    const [created] = await db.insert(users).values({ ...user, password: hashedPassword }).returning();
    return created;
  }

  async updateUser(id: string, user: Partial<InsertUser>): Promise<User> {
    const data = { ...user };
    if (data.password) {
      data.password = await bcrypt.hash(data.password, 10);
    }
    const [updated] = await db.update(users).set(data).where(eq(users.id, id)).returning();
    return updated;
  }

  async updateUserPasswordDirect(id: string, hashedPassword: string): Promise<void> {
    await db.update(users).set({ password: hashedPassword }).where(eq(users.id, id));
  }

  async deleteUser(id: string): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }

  async getClients(): Promise<Client[]> {
    return db.select().from(clients);
  }

  async getClient(id: string): Promise<Client | undefined> {
    const [client] = await db.select().from(clients).where(eq(clients.id, id));
    return client;
  }

  async createClient(client: InsertClient): Promise<Client> {
    const [created] = await db.insert(clients).values(client).returning();
    return created;
  }

  async updateClient(id: string, client: Partial<InsertClient>): Promise<Client> {
    const [updated] = await db.update(clients).set(client).where(eq(clients.id, id)).returning();
    return updated;
  }

  async deleteClient(id: string): Promise<void> {
    await db.delete(clients).where(eq(clients.id, id));
  }

  async getItems(): Promise<Item[]> {
    return db.select().from(items);
  }

  async getItem(id: string): Promise<Item | undefined> {
    const [item] = await db.select().from(items).where(eq(items.id, id));
    return item;
  }

  async createItem(item: InsertItem): Promise<Item> {
    const [created] = await db.insert(items).values(item).returning();
    return created;
  }

  async updateItem(id: string, item: Partial<InsertItem>): Promise<Item> {
    const [updated] = await db.update(items).set(item).where(eq(items.id, id)).returning();
    return updated;
  }

  async getSuppliers(): Promise<Supplier[]> {
    return db.select().from(suppliers);
  }

  async getSupplier(id: string): Promise<Supplier | undefined> {
    const [supplier] = await db.select().from(suppliers).where(eq(suppliers.id, id));
    return supplier;
  }

  async createSupplier(supplier: InsertSupplier): Promise<Supplier> {
    const [created] = await db.insert(suppliers).values(supplier).returning();
    return created;
  }

  async updateSupplier(id: string, supplier: Partial<InsertSupplier>): Promise<Supplier> {
    const [updated] = await db.update(suppliers).set(supplier).where(eq(suppliers.id, id)).returning();
    return updated;
  }

  async getItemSupplierPrices(itemId: string): Promise<ItemSupplierPrice[]> {
    return db.select().from(itemSupplierPrices).where(eq(itemSupplierPrices.itemId, itemId));
  }

  async createItemSupplierPrice(price: InsertItemSupplierPrice): Promise<ItemSupplierPrice> {
    const [created] = await db.insert(itemSupplierPrices).values(price).returning();
    return created;
  }

  async updateItemSupplierPrice(id: string, price: Partial<InsertItemSupplierPrice>): Promise<ItemSupplierPrice> {
    const [updated] = await db.update(itemSupplierPrices).set(price).where(eq(itemSupplierPrices.id, id)).returning();
    return updated;
  }

  async deleteItemSupplierPrice(id: string): Promise<void> {
    await db.delete(itemSupplierPrices).where(eq(itemSupplierPrices.id, id));
  }

  async getPriceHistory(itemId: string): Promise<PriceHistory[]> {
    return db.select().from(priceHistory).where(eq(priceHistory.itemId, itemId)).orderBy(desc(priceHistory.effectiveDate));
  }

  async createPriceHistory(history: InsertPriceHistory): Promise<PriceHistory> {
    const [created] = await db.insert(priceHistory).values(history).returning();
    return created;
  }

  async getDeals(): Promise<Deal[]> {
    return db.select().from(deals);
  }

  async getDeal(id: string): Promise<Deal | undefined> {
    const [deal] = await db.select().from(deals).where(eq(deals.id, id));
    return deal;
  }

  async createDeal(deal: InsertDeal): Promise<Deal> {
    const [created] = await db.insert(deals).values(deal).returning();
    return created;
  }

  async updateDeal(id: string, deal: Partial<InsertDeal>): Promise<Deal> {
    const [updated] = await db.update(deals).set(deal).where(eq(deals.id, id)).returning();
    return updated;
  }

  async getDealItems(dealId: string): Promise<DealItem[]> {
    return db.select().from(dealItems).where(eq(dealItems.dealId, dealId));
  }

  async createDealItem(item: InsertDealItem): Promise<DealItem> {
    const [created] = await db.insert(dealItems).values(item).returning();
    return created;
  }

  async deleteDealItem(id: string): Promise<void> {
    await db.delete(dealItems).where(eq(dealItems.id, id));
  }

  async getDealMilestones(dealId: string): Promise<DealMilestone[]> {
    return db.select().from(dealMilestones).where(eq(dealMilestones.dealId, dealId));
  }

  async createDealMilestone(milestone: InsertDealMilestone): Promise<DealMilestone> {
    const [created] = await db.insert(dealMilestones).values(milestone).returning();
    return created;
  }

  async updateDealMilestone(id: string, milestone: Partial<InsertDealMilestone>): Promise<DealMilestone> {
    const [updated] = await db.update(dealMilestones).set(milestone).where(eq(dealMilestones.id, id)).returning();
    return updated;
  }

  async deleteDealMilestone(id: string): Promise<void> {
    await db.delete(dealMilestones).where(eq(dealMilestones.id, id));
  }

  async getProjects(): Promise<Project[]> {
    return db.select().from(projects);
  }

  async getProject(id: string): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project;
  }

  async createProject(project: InsertProject): Promise<Project> {
    const [created] = await db.insert(projects).values(project).returning();
    return created;
  }

  async updateProject(id: string, project: Partial<InsertProject>): Promise<Project> {
    const [updated] = await db.update(projects).set(project).where(eq(projects.id, id)).returning();
    return updated;
  }

  async getProjectItems(projectId: string): Promise<ProjectItem[]> {
    return db.select().from(projectItems).where(eq(projectItems.projectId, projectId));
  }

  async createProjectItem(item: InsertProjectItem): Promise<ProjectItem> {
    const [created] = await db.insert(projectItems).values(item).returning();
    return created;
  }

  async updateProjectItem(id: string, item: Partial<InsertProjectItem>): Promise<ProjectItem> {
    const [updated] = await db.update(projectItems).set(item).where(eq(projectItems.id, id)).returning();
    return updated;
  }

  async getProjectMilestones(projectId: string): Promise<ProjectMilestone[]> {
    return db.select().from(projectMilestones).where(eq(projectMilestones.projectId, projectId));
  }

  async createProjectMilestone(milestone: InsertProjectMilestone): Promise<ProjectMilestone> {
    const [created] = await db.insert(projectMilestones).values(milestone).returning();
    return created;
  }

  async updateProjectMilestone(id: string, milestone: Partial<InsertProjectMilestone>): Promise<ProjectMilestone> {
    const [updated] = await db.update(projectMilestones).set(milestone).where(eq(projectMilestones.id, id)).returning();
    return updated;
  }

  async getEmployees(): Promise<Employee[]> {
    return db.select().from(employees);
  }

  async getEmployee(id: string): Promise<Employee | undefined> {
    const [employee] = await db.select().from(employees).where(eq(employees.id, id));
    return employee;
  }

  async createEmployee(employee: InsertEmployee): Promise<Employee> {
    const [created] = await db.insert(employees).values(employee).returning();
    return created;
  }

  async updateEmployee(id: string, employee: Partial<InsertEmployee>): Promise<Employee> {
    const [updated] = await db.update(employees).set(employee).where(eq(employees.id, id)).returning();
    return updated;
  }

  async getAllocations(projectId?: string): Promise<Allocation[]> {
    if (projectId) {
      return db.select().from(allocations).where(eq(allocations.projectId, projectId));
    }
    return db.select().from(allocations);
  }

  async getEmployeeAllocations(employeeId: string): Promise<Allocation[]> {
    return db.select().from(allocations).where(eq(allocations.employeeId, employeeId));
  }

  async createAllocation(allocation: InsertAllocation): Promise<Allocation> {
    const [created] = await db.insert(allocations).values(allocation).returning();
    return created;
  }

  async updateAllocation(id: string, allocation: Partial<InsertAllocation>): Promise<Allocation> {
    const [updated] = await db.update(allocations).set(allocation).where(eq(allocations.id, id)).returning();
    return updated;
  }

  async deleteAllocation(id: string): Promise<void> {
    await db.delete(allocations).where(eq(allocations.id, id));
  }

  async getActivities(limit?: number): Promise<Activity[]> {
    const query = db.select().from(activities).orderBy(desc(activities.timestamp));
    if (limit) {
      return query.limit(limit);
    }
    return query;
  }

  async createActivity(activity: InsertActivity): Promise<Activity> {
    const [created] = await db.insert(activities).values(activity).returning();
    return created;
  }

  async getCompanySettings(): Promise<CompanySettings | undefined> {
    const [settings] = await db.select().from(companySettings).limit(1);
    return settings;
  }

  async upsertCompanySettings(settings: InsertCompanySettings): Promise<CompanySettings> {
    const existing = await this.getCompanySettings();
    if (existing) {
      const [updated] = await db.update(companySettings).set(settings).where(eq(companySettings.id, existing.id)).returning();
      return updated;
    }
    const [created] = await db.insert(companySettings).values(settings).returning();
    return created;
  }

  async getDashboardStats(): Promise<{ activeProjects: number; totalRevenue: number; overdueMilestones: number }> {
    const [activeResult] = await db.select({ count: sql<number>`count(*)::int` }).from(projects).where(eq(projects.status, "active"));
    const [revenueResult] = await db.select({ total: sql<number>`coalesce(sum(${projects.totalBudget}), 0)::float` }).from(projects);
    const [overdueResult] = await db.select({ count: sql<number>`count(*)::int` }).from(projectMilestones).where(
      and(
        eq(projectMilestones.status, "pending"),
        sql`${projectMilestones.expectedDate} < current_date`
      )
    );
    return {
      activeProjects: activeResult.count,
      totalRevenue: revenueResult.total,
      overdueMilestones: overdueResult.count,
    };
  }
}

export const storage = new DatabaseStorage();
