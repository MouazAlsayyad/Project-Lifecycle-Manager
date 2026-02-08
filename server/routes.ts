import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import bcrypt from "bcrypt";
import { storage } from "./storage";
import {
  insertUserSchema,
  insertClientSchema,
  insertItemSchema,
  insertSupplierSchema,
  insertItemSupplierPriceSchema,
  insertPriceHistorySchema,
  insertDealSchema,
  insertDealItemSchema,
  insertDealMilestoneSchema,
  insertProjectMilestoneSchema,
  insertEmployeeSchema,
  insertAllocationSchema,
  insertActivitySchema,
  insertCompanySettingsSchema,
} from "@shared/schema";

function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  next();
}

function requireInternalUser(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  if (req.session.role === "customer") {
    return res.status(403).json({ message: "Access denied" });
  }
  next();
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Auth routes
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ message: "Username and password are required" });
      }
      const user = await storage.getUserByUsername(username);
      if (!user) {
        return res.status(401).json({ message: "Invalid username or password" });
      }
      const passwordValid = await bcrypt.compare(password, user.password);
      if (!passwordValid) {
        return res.status(401).json({ message: "Invalid username or password" });
      }
      if (!user.isActive) {
        return res.status(403).json({ message: "Account is deactivated" });
      }
      req.session.userId = user.id;
      req.session.role = user.role;
      req.session.clientId = user.clientId ?? null;
      const { password: _, ...sanitized } = user;
      res.json(sanitized);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ message: "Failed to logout" });
      }
      res.clearCookie("connect.sid");
      res.json({ message: "Logged out" });
    });
  });

  app.get("/api/auth/me", async (req, res) => {
    if (!req.session.userId) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    try {
      const user = await storage.getUser(req.session.userId);
      if (!user) {
        req.session.destroy(() => {});
        return res.status(401).json({ message: "User not found" });
      }
      const { password: _, ...sanitized } = user;
      res.json(sanitized);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Customer-facing API routes (no financial data)
  app.get("/api/customer/projects", requireAuth, async (req, res) => {
    try {
      if (req.session.role !== "customer" || !req.session.clientId) {
        return res.status(403).json({ message: "Access denied" });
      }
      const allProjects = await storage.getProjects();
      const customerProjects = allProjects
        .filter((p) => p.clientId === req.session.clientId)
        .map(({ totalBudget, actualSpent, ...rest }) => rest);
      res.json(customerProjects);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/customer/projects/:id", requireAuth, async (req, res) => {
    try {
      if (req.session.role !== "customer" || !req.session.clientId) {
        return res.status(403).json({ message: "Access denied" });
      }
      const projectId = req.params.id as string;
      const project = await storage.getProject(projectId);
      if (!project || project.clientId !== req.session.clientId) {
        return res.status(404).json({ message: "Project not found" });
      }
      const { totalBudget, actualSpent, ...sanitized } = project;
      res.json(sanitized);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/customer/projects/:id/milestones", requireAuth, async (req, res) => {
    try {
      if (req.session.role !== "customer" || !req.session.clientId) {
        return res.status(403).json({ message: "Access denied" });
      }
      const projectId = req.params.id as string;
      const project = await storage.getProject(projectId);
      if (!project || project.clientId !== req.session.clientId) {
        return res.status(404).json({ message: "Project not found" });
      }
      const milestones = await storage.getProjectMilestones(projectId);
      res.json(milestones);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Users
  app.get("/api/users", requireInternalUser, async (_req, res) => {
    try {
      const result = await storage.getUsers();
      const sanitized = result.map(({ password, ...rest }) => rest);
      res.json(sanitized);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/users", requireInternalUser, async (req, res) => {
    try {
      const data = insertUserSchema.parse(req.body);
      const result = await storage.createUser(data);
      const { password, ...sanitized } = result;
      res.status(201).json(sanitized);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch("/api/users/:id", requireInternalUser, async (req, res) => {
    try {
      const validated = insertUserSchema.partial().parse(req.body);
      const result = await storage.updateUser(req.params.id, validated);
      const { password, ...sanitized } = result;
      res.json(sanitized);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/users/:id", requireInternalUser, async (req, res) => {
    try {
      await storage.deleteUser(req.params.id);
      res.status(204).send();
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Clients
  app.get("/api/clients", requireInternalUser, async (_req, res) => {
    try {
      const result = await storage.getClients();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/clients/:id", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.getClient(req.params.id);
      if (!result) return res.status(404).json({ message: "Client not found" });
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/clients", requireInternalUser, async (req, res) => {
    try {
      const validated = insertClientSchema.parse(req.body);
      const result = await storage.createClient(validated);
      res.status(201).json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  app.patch("/api/clients/:id", requireInternalUser, async (req, res) => {
    try {
      const validated = insertClientSchema.partial().parse(req.body);
      const result = await storage.updateClient(req.params.id, validated);
      res.json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/clients/:id", requireInternalUser, async (req, res) => {
    try {
      await storage.deleteClient(req.params.id);
      res.status(204).send();
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Items
  app.get("/api/items", requireInternalUser, async (_req, res) => {
    try {
      const result = await storage.getItems();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/items/:id", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.getItem(req.params.id);
      if (!result) return res.status(404).json({ message: "Item not found" });
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/items", requireInternalUser, async (req, res) => {
    try {
      const validated = insertItemSchema.parse(req.body);
      const result = await storage.createItem(validated);
      res.status(201).json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  app.patch("/api/items/:id", requireInternalUser, async (req, res) => {
    try {
      const validated = insertItemSchema.partial().parse(req.body);
      const result = await storage.updateItem(req.params.id, validated);
      res.json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  // Item Supplier Prices (nested under items)
  app.get("/api/items/:id/supplier-prices", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.getItemSupplierPrices(req.params.id);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/items/:id/price-history", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.getPriceHistory(req.params.id);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Item Supplier Prices (standalone)
  app.post("/api/item-supplier-prices", requireInternalUser, async (req, res) => {
    try {
      const validated = insertItemSupplierPriceSchema.parse(req.body);
      const result = await storage.createItemSupplierPrice(validated);
      res.status(201).json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  app.patch("/api/item-supplier-prices/:id", requireInternalUser, async (req, res) => {
    try {
      const validated = insertItemSupplierPriceSchema.partial().parse(req.body);
      const result = await storage.updateItemSupplierPrice(req.params.id, validated);
      res.json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/item-supplier-prices/:id", requireInternalUser, async (req, res) => {
    try {
      await storage.deleteItemSupplierPrice(req.params.id);
      res.status(204).send();
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Price History
  app.post("/api/price-history", requireInternalUser, async (req, res) => {
    try {
      const validated = insertPriceHistorySchema.parse(req.body);
      const result = await storage.createPriceHistory(validated);
      res.status(201).json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  // Suppliers
  app.get("/api/suppliers", requireInternalUser, async (_req, res) => {
    try {
      const result = await storage.getSuppliers();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/suppliers/:id", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.getSupplier(req.params.id);
      if (!result) return res.status(404).json({ message: "Supplier not found" });
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/suppliers", requireInternalUser, async (req, res) => {
    try {
      const validated = insertSupplierSchema.parse(req.body);
      const result = await storage.createSupplier(validated);
      res.status(201).json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  app.patch("/api/suppliers/:id", requireInternalUser, async (req, res) => {
    try {
      const validated = insertSupplierSchema.partial().parse(req.body);
      const result = await storage.updateSupplier(req.params.id, validated);
      res.json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  // Deals
  app.get("/api/deals", requireInternalUser, async (_req, res) => {
    try {
      const result = await storage.getDeals();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/deals/:id", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.getDeal(req.params.id);
      if (!result) return res.status(404).json({ message: "Deal not found" });
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/deals", requireInternalUser, async (req, res) => {
    try {
      const validated = insertDealSchema.parse(req.body);
      const result = await storage.createDeal(validated);
      res.status(201).json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  app.patch("/api/deals/:id", requireInternalUser, async (req, res) => {
    try {
      const validated = insertDealSchema.partial().parse(req.body);
      const result = await storage.updateDeal(req.params.id, validated);
      res.json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  // Deal Items
  app.get("/api/deals/:id/items", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.getDealItems(req.params.id);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/deal-items", requireInternalUser, async (req, res) => {
    try {
      const validated = insertDealItemSchema.parse(req.body);
      const result = await storage.createDealItem(validated);
      res.status(201).json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/deal-items/:id", requireInternalUser, async (req, res) => {
    try {
      await storage.deleteDealItem(req.params.id);
      res.status(204).send();
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Deal Milestones
  app.get("/api/deals/:id/milestones", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.getDealMilestones(req.params.id);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/deal-milestones", requireInternalUser, async (req, res) => {
    try {
      const validated = insertDealMilestoneSchema.parse(req.body);
      const result = await storage.createDealMilestone(validated);
      res.status(201).json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  app.patch("/api/deal-milestones/:id", requireInternalUser, async (req, res) => {
    try {
      const validated = insertDealMilestoneSchema.partial().parse(req.body);
      const result = await storage.updateDealMilestone(req.params.id, validated);
      res.json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/deal-milestones/:id", requireInternalUser, async (req, res) => {
    try {
      await storage.deleteDealMilestone(req.params.id);
      res.status(204).send();
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Deal Approve (special route)
  app.post("/api/deals/:id/approve", requireInternalUser, async (req, res) => {
    try {
      const dealId = req.params.id;
      const deal = await storage.getDeal(dealId);
      if (!deal) return res.status(404).json({ message: "Deal not found" });

      const priceLockRef = `PL-${Date.now()}`;

      await storage.updateDeal(dealId, {
        status: "approved",
        approvedAt: new Date(),
        approvedBy: req.body.approvedBy || "system",
        priceLockRef,
      } as any);

      const project = await storage.createProject({
        dealId,
        name: deal.title,
        clientId: deal.clientId,
        status: "active",
        managedBy: deal.managedBy,
        startDate: deal.startDate,
        totalBudget: deal.totalValue,
        actualSpent: 0,
      });

      const dealItemsList = await storage.getDealItems(dealId);
      for (const di of dealItemsList) {
        await storage.createProjectItem({
          projectId: project.id,
          itemId: di.itemId,
          supplierId: di.supplierId,
          itemName: di.itemName,
          supplierName: di.supplierName,
          quantity: di.quantity,
          unitPrice: di.unitPrice,
          unit: di.unit,
          lockedSubtotal: di.subtotal,
          currentMarketPrice: di.unitPrice,
          priceLockRef,
        });
      }

      const dealMilestonesList = await storage.getDealMilestones(dealId);
      for (const dm of dealMilestonesList) {
        await storage.createProjectMilestone({
          projectId: project.id,
          name: dm.name,
          description: dm.description,
          percentage: dm.percentage,
          expectedDate: dm.expectedDate,
          status: "pending",
        });
      }

      await storage.createActivity({
        type: "deal_approved",
        description: `Deal "${deal.title}" approved and converted to project`,
        entityType: "project",
        entityId: project.id,
        userId: req.body.approvedBy || "system",
      });

      res.json(project);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Projects
  app.get("/api/projects", requireInternalUser, async (_req, res) => {
    try {
      const result = await storage.getProjects();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/projects/:id", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.getProject(req.params.id);
      if (!result) return res.status(404).json({ message: "Project not found" });
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/projects", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.createProject(req.body);
      res.status(201).json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.patch("/api/projects/:id", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.updateProject(req.params.id, req.body);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Project Items
  app.get("/api/projects/:id/items", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.getProjectItems(req.params.id);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/project-items", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.createProjectItem(req.body);
      res.status(201).json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.patch("/api/project-items/:id", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.updateProjectItem(req.params.id, req.body);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Project Milestones
  app.get("/api/projects/:id/milestones", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.getProjectMilestones(req.params.id);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/project-milestones", requireInternalUser, async (req, res) => {
    try {
      const validated = insertProjectMilestoneSchema.parse(req.body);
      const result = await storage.createProjectMilestone(validated);
      res.status(201).json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  app.patch("/api/project-milestones/:id", requireInternalUser, async (req, res) => {
    try {
      const validated = insertProjectMilestoneSchema.partial().parse(req.body);
      const result = await storage.updateProjectMilestone(req.params.id, validated);
      res.json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  // Project Allocations
  app.get("/api/projects/:id/allocations", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.getAllocations(req.params.id);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Employees
  app.get("/api/employees", requireInternalUser, async (_req, res) => {
    try {
      const result = await storage.getEmployees();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/employees/:id", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.getEmployee(req.params.id);
      if (!result) return res.status(404).json({ message: "Employee not found" });
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/employees", requireInternalUser, async (req, res) => {
    try {
      const validated = insertEmployeeSchema.parse(req.body);
      const result = await storage.createEmployee(validated);
      res.status(201).json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  app.patch("/api/employees/:id", requireInternalUser, async (req, res) => {
    try {
      const validated = insertEmployeeSchema.partial().parse(req.body);
      const result = await storage.updateEmployee(req.params.id, validated);
      res.json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  // Employee Allocations
  app.get("/api/employees/:id/allocations", requireInternalUser, async (req, res) => {
    try {
      const result = await storage.getEmployeeAllocations(req.params.id);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Allocations
  app.get("/api/allocations", requireInternalUser, async (req, res) => {
    try {
      const projectId = req.query.projectId as string | undefined;
      const result = await storage.getAllocations(projectId);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/allocations", requireInternalUser, async (req, res) => {
    try {
      const validated = insertAllocationSchema.parse(req.body);
      const result = await storage.createAllocation(validated);
      res.status(201).json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  app.patch("/api/allocations/:id", requireInternalUser, async (req, res) => {
    try {
      const validated = insertAllocationSchema.partial().parse(req.body);
      const result = await storage.updateAllocation(req.params.id, validated);
      res.json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/allocations/:id", requireInternalUser, async (req, res) => {
    try {
      await storage.deleteAllocation(req.params.id);
      res.status(204).send();
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Activities
  app.get("/api/activities", requireInternalUser, async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
      const result = await storage.getActivities(limit);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/activities", requireInternalUser, async (req, res) => {
    try {
      const validated = insertActivitySchema.parse(req.body);
      const result = await storage.createActivity(validated);
      res.status(201).json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  // Company Settings
  app.get("/api/company-settings", requireInternalUser, async (_req, res) => {
    try {
      const result = await storage.getCompanySettings();
      res.json(result || {});
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/company-settings", requireInternalUser, async (req, res) => {
    try {
      const validated = insertCompanySettingsSchema.parse(req.body);
      const result = await storage.upsertCompanySettings(validated);
      res.json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: error.message });
    }
  });

  // Dashboard Stats
  app.get("/api/dashboard/stats", requireInternalUser, async (_req, res) => {
    try {
      const result = await storage.getDashboardStats();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  await migratePasswordsToHashed();
  await seedDatabase();

  return httpServer;
}

async function migratePasswordsToHashed() {
  try {
    const allUsers = await storage.getUsers();
    for (const user of allUsers) {
      if (!user.password.startsWith("$2b$") && !user.password.startsWith("$2a$")) {
        const hashed = await bcrypt.hash(user.password, 10);
        await storage.updateUserPasswordDirect(user.id, hashed);
        console.log(`Migrated password for user: ${user.username}`);
      }
    }
  } catch (error) {
    console.error("Password migration error:", error);
  }
}

async function seedDatabase() {
  const existingClients = await storage.getClients();
  if (existingClients.length > 0) return;

  console.log("Seeding database...");

  await Promise.all([
    storage.createUser({ username: "admin", password: "admin123", name: "System Admin", email: "admin@vision.com", role: "admin" }),
    storage.createUser({ username: "sarah.pm", password: "pass123", name: "Sarah Wilson", email: "sarah@vision.com", role: "pm" }),
    storage.createUser({ username: "john.team", password: "pass123", name: "John Cooper", email: "john@vision.com", role: "team_member" }),
    storage.createUser({ username: "viewer", password: "pass123", name: "Demo Viewer", email: "viewer@vision.com", role: "viewer" }),
  ]);

  await storage.upsertCompanySettings({
    legalName: "Vision Technologies Ltd.",
    tradingName: "Vision Tech",
    trn: "TRN-987654321",
    registrationNumber: "CR-2025-0456",
    address: "123 Business Tower, Sheikh Zayed Road, Dubai, UAE",
    phone: "+971 4 555 1234",
    email: "info@visiontech.ae",
    website: "https://visiontech.ae",
  });

  const [acme, global, meridian, pinnacle] = await Promise.all([
    storage.createClient({ name: "Acme Corporation", contactPerson: "John Doe", email: "john@acme.com", phone: "+971 4 555 2001", address: "456 Commerce St, Abu Dhabi", trn: "TRN-100001" }),
    storage.createClient({ name: "Global Enterprises", contactPerson: "Sarah Wilson", email: "sarah@global.com", phone: "+971 4 555 2002", address: "789 Trade Center, Sharjah", trn: "TRN-100002" }),
    storage.createClient({ name: "Meridian Properties", contactPerson: "Ahmed Al-Rashid", email: "ahmed@meridian.ae", phone: "+971 4 555 2003", address: "101 Marina Walk, Dubai", trn: "TRN-100003" }),
    storage.createClient({ name: "Pinnacle Industries", contactPerson: "Lisa Chen", email: "lisa@pinnacle.com", phone: "+971 4 555 2004", address: "55 Industrial Zone, Ajman", trn: "TRN-100004" }),
  ]);

  await Promise.all([
    storage.createUser({ username: "acme.client", password: "client123", name: "John Doe", email: "john@acme.com", role: "customer", clientId: acme.id }),
    storage.createUser({ username: "global.client", password: "client123", name: "Sarah Wilson", email: "sarah@global.com", role: "customer", clientId: global.id }),
  ]);

  const [metroSteel, quickMix, buildMart, nationalMat] = await Promise.all([
    storage.createSupplier({ name: "Metro Steel Co.", contactPerson: "Omar Hassan", email: "omar@metrosteel.ae", phone: "+971 4 555 3001" }),
    storage.createSupplier({ name: "QuickMix Concrete", contactPerson: "Ali Farouk", email: "ali@quickmix.ae", phone: "+971 4 555 3002" }),
    storage.createSupplier({ name: "BuildMart Wholesale", contactPerson: "Ravi Patel", email: "ravi@buildmart.ae", phone: "+971 4 555 3003" }),
    storage.createSupplier({ name: "National Materials Ltd.", contactPerson: "Fatima Al-Sayed", email: "fatima@national.ae", phone: "+971 4 555 3004" }),
  ]);

  const [mat001, mat002, mat003, mat004, srv001, srv002, eqp001, eqp002] = await Promise.all([
    storage.createItem({ code: "MAT-001", name: "Steel Rebar 12mm", category: "material", unit: "ton", description: "High-grade steel rebar for reinforced concrete", basePrice: 450, currency: "USD", taxCategory: "taxable" }),
    storage.createItem({ code: "MAT-002", name: "Concrete Mix Grade 30", category: "material", unit: "m\u00B3", description: "Standard structural concrete mix", basePrice: 95, currency: "USD", taxCategory: "taxable" }),
    storage.createItem({ code: "MAT-003", name: "Portland Cement Type I", category: "material", unit: "ton", description: "General purpose portland cement", basePrice: 280, currency: "USD", taxCategory: "taxable" }),
    storage.createItem({ code: "MAT-004", name: "Aluminum Sheets 2mm", category: "material", unit: "sheet", description: "Premium aluminum sheets for cladding", basePrice: 85, currency: "USD", taxCategory: "taxable" }),
    storage.createItem({ code: "SRV-001", name: "Senior Engineer - Consulting", category: "service", unit: "hours", description: "Senior engineering consulting services", basePrice: 150, currency: "USD", taxCategory: "taxable" }),
    storage.createItem({ code: "SRV-002", name: "Project Management Services", category: "service", unit: "hours", description: "Professional project management", basePrice: 120, currency: "USD", taxCategory: "taxable" }),
    storage.createItem({ code: "EQP-001", name: "Crane Rental - 50T", category: "equipment", unit: "day", description: "50-ton mobile crane daily rental", basePrice: 2500, currency: "USD", taxCategory: "taxable" }),
    storage.createItem({ code: "EQP-002", name: "Scaffolding System", category: "equipment", unit: "m\u00B2", description: "Complete scaffolding system rental", basePrice: 12, currency: "USD", taxCategory: "taxable" }),
  ]);

  await Promise.all([
    storage.createItemSupplierPrice({ itemId: mat001.id, supplierId: metroSteel.id, price: 450, leadTimeDays: 3, minOrderQty: 5, isPreferred: true }),
    storage.createItemSupplierPrice({ itemId: mat001.id, supplierId: nationalMat.id, price: 425, leadTimeDays: 7, minOrderQty: 10, isPreferred: false }),
    storage.createItemSupplierPrice({ itemId: mat001.id, supplierId: buildMart.id, price: 480, leadTimeDays: 1, minOrderQty: 1, isPreferred: false }),
    storage.createItemSupplierPrice({ itemId: mat002.id, supplierId: quickMix.id, price: 95, leadTimeDays: 2, minOrderQty: 10, isPreferred: true }),
    storage.createItemSupplierPrice({ itemId: mat002.id, supplierId: buildMart.id, price: 98, leadTimeDays: 1, minOrderQty: 5, isPreferred: false }),
    storage.createItemSupplierPrice({ itemId: mat003.id, supplierId: nationalMat.id, price: 280, leadTimeDays: 5, minOrderQty: 20, isPreferred: true }),
    storage.createItemSupplierPrice({ itemId: mat003.id, supplierId: metroSteel.id, price: 290, leadTimeDays: 3, minOrderQty: 10, isPreferred: false }),
    storage.createItemSupplierPrice({ itemId: eqp001.id, supplierId: buildMart.id, price: 2500, leadTimeDays: 1, minOrderQty: 1, isPreferred: true }),
  ]);

  await Promise.all([
    storage.createPriceHistory({ itemId: mat001.id, supplierId: metroSteel.id, price: 420, effectiveDate: "2024-10-01", reason: "Initial price", changedBy: "system" }),
    storage.createPriceHistory({ itemId: mat001.id, supplierId: metroSteel.id, price: 435, effectiveDate: "2024-12-01", reason: "Market adjustment", changedBy: "system" }),
    storage.createPriceHistory({ itemId: mat001.id, supplierId: metroSteel.id, price: 450, effectiveDate: "2025-01-15", reason: "Q1 price update", changedBy: "system" }),
    storage.createPriceHistory({ itemId: mat002.id, supplierId: quickMix.id, price: 90, effectiveDate: "2024-09-01", reason: "Initial price", changedBy: "system" }),
    storage.createPriceHistory({ itemId: mat002.id, supplierId: quickMix.id, price: 95, effectiveDate: "2025-01-01", reason: "Annual adjustment", changedBy: "system" }),
  ]);

  const deal1 = await storage.createDeal({
    title: "Marina Tower Fit-Out",
    clientId: acme.id,
    description: "Complete interior fit-out for Marina Tower commercial floors 5-12",
    status: "approved",
    startDate: "2025-02-01",
    duration: "8 months",
    managedBy: "admin",
    totalValue: 285000,
    approvedAt: new Date("2025-01-20"),
    approvedBy: "admin",
    priceLockRef: "PL-1737370000000",
  });

  const deal2 = await storage.createDeal({
    title: "Global HQ Renovation",
    clientId: global.id,
    description: "Full renovation of Global Enterprises headquarters including structural work",
    status: "approved",
    startDate: "2025-01-15",
    duration: "6 months",
    managedBy: "admin",
    totalValue: 152000,
    approvedAt: new Date("2025-01-10"),
    approvedBy: "admin",
    priceLockRef: "PL-1736510000000",
  });

  const deal3 = await storage.createDeal({
    title: "Meridian Villa Complex",
    clientId: meridian.id,
    description: "Construction materials and project management for 5-villa residential complex",
    status: "new",
    startDate: "2025-04-01",
    duration: "12 months",
    managedBy: "admin",
    totalValue: 480000,
  });

  await Promise.all([
    storage.createDealItem({ dealId: deal1.id, itemId: mat001.id, supplierId: metroSteel.id, itemName: "Steel Rebar 12mm", supplierName: "Metro Steel Co.", quantity: 100, unitPrice: 450, unit: "ton", subtotal: 45000 }),
    storage.createDealItem({ dealId: deal1.id, itemId: mat002.id, supplierId: quickMix.id, itemName: "Concrete Mix Grade 30", supplierName: "QuickMix Concrete", quantity: 500, unitPrice: 95, unit: "m\u00B3", subtotal: 47500 }),
    storage.createDealItem({ dealId: deal1.id, itemId: srv001.id, supplierId: null, itemName: "Senior Engineer - Consulting", supplierName: null, quantity: 400, unitPrice: 150, unit: "hours", subtotal: 60000 }),
    storage.createDealItem({ dealId: deal1.id, itemId: eqp001.id, supplierId: buildMart.id, itemName: "Crane Rental - 50T", supplierName: "BuildMart Wholesale", quantity: 30, unitPrice: 2500, unit: "day", subtotal: 75000 }),
  ]);

  await Promise.all([
    storage.createDealItem({ dealId: deal2.id, itemId: mat003.id, supplierId: nationalMat.id, itemName: "Portland Cement Type I", supplierName: "National Materials Ltd.", quantity: 200, unitPrice: 280, unit: "ton", subtotal: 56000 }),
    storage.createDealItem({ dealId: deal2.id, itemId: mat004.id, supplierId: buildMart.id, itemName: "Aluminum Sheets 2mm", supplierName: "BuildMart Wholesale", quantity: 400, unitPrice: 85, unit: "sheet", subtotal: 34000 }),
    storage.createDealItem({ dealId: deal2.id, itemId: srv002.id, supplierId: null, itemName: "Project Management Services", supplierName: null, quantity: 300, unitPrice: 120, unit: "hours", subtotal: 36000 }),
  ]);

  await Promise.all([
    storage.createDealMilestone({ dealId: deal1.id, name: "Foundation Complete", description: "All foundation work and ground floor structural elements", percentage: 25, expectedDate: "2025-04-01" }),
    storage.createDealMilestone({ dealId: deal1.id, name: "Structural Frame", description: "Steel framework and core structure for floors 5-12", percentage: 50, expectedDate: "2025-06-01" }),
    storage.createDealMilestone({ dealId: deal1.id, name: "MEP Installation", description: "Mechanical, electrical and plumbing systems", percentage: 75, expectedDate: "2025-08-01" }),
    storage.createDealMilestone({ dealId: deal1.id, name: "Final Handover", description: "Finishing touches, inspections, and client handover", percentage: 100, expectedDate: "2025-10-01" }),
  ]);

  await Promise.all([
    storage.createDealMilestone({ dealId: deal2.id, name: "Demolition Complete", description: "Controlled demolition and site preparation", percentage: 20, expectedDate: "2025-02-15" }),
    storage.createDealMilestone({ dealId: deal2.id, name: "Structural Work", description: "New walls, floors, and ceiling modifications", percentage: 50, expectedDate: "2025-04-01" }),
    storage.createDealMilestone({ dealId: deal2.id, name: "Interior Fit-Out", description: "Office partitions, flooring, painting", percentage: 80, expectedDate: "2025-06-01" }),
    storage.createDealMilestone({ dealId: deal2.id, name: "Handover", description: "Final inspection and handover", percentage: 100, expectedDate: "2025-07-15" }),
  ]);

  const project1 = await storage.createProject({
    dealId: deal1.id,
    name: "Marina Tower Fit-Out",
    clientId: acme.id,
    status: "active",
    managedBy: "admin",
    startDate: "2025-02-01",
    totalBudget: 285000,
    actualSpent: 67500,
  });

  const project2 = await storage.createProject({
    dealId: deal2.id,
    name: "Global HQ Renovation",
    clientId: global.id,
    status: "active",
    managedBy: "admin",
    startDate: "2025-01-15",
    totalBudget: 152000,
    actualSpent: 45000,
  });

  await Promise.all([
    storage.createProjectItem({ projectId: project1.id, itemId: mat001.id, supplierId: metroSteel.id, itemName: "Steel Rebar 12mm", supplierName: "Metro Steel Co.", quantity: 100, unitPrice: 450, unit: "ton", lockedSubtotal: 45000, currentMarketPrice: 460, priceLockRef: "PL-1737370000000" }),
    storage.createProjectItem({ projectId: project1.id, itemId: mat002.id, supplierId: quickMix.id, itemName: "Concrete Mix Grade 30", supplierName: "QuickMix Concrete", quantity: 500, unitPrice: 95, unit: "m\u00B3", lockedSubtotal: 47500, currentMarketPrice: 98, priceLockRef: "PL-1737370000000" }),
    storage.createProjectItem({ projectId: project1.id, itemId: srv001.id, supplierId: null, itemName: "Senior Engineer - Consulting", supplierName: null, quantity: 400, unitPrice: 150, unit: "hours", lockedSubtotal: 60000, currentMarketPrice: 150, priceLockRef: "PL-1737370000000" }),
    storage.createProjectItem({ projectId: project1.id, itemId: eqp001.id, supplierId: buildMart.id, itemName: "Crane Rental - 50T", supplierName: "BuildMart Wholesale", quantity: 30, unitPrice: 2500, unit: "day", lockedSubtotal: 75000, currentMarketPrice: 2600, priceLockRef: "PL-1737370000000" }),
  ]);

  await Promise.all([
    storage.createProjectItem({ projectId: project2.id, itemId: mat003.id, supplierId: nationalMat.id, itemName: "Portland Cement Type I", supplierName: "National Materials Ltd.", quantity: 200, unitPrice: 280, unit: "ton", lockedSubtotal: 56000, currentMarketPrice: 285, priceLockRef: "PL-1736510000000" }),
    storage.createProjectItem({ projectId: project2.id, itemId: mat004.id, supplierId: buildMart.id, itemName: "Aluminum Sheets 2mm", supplierName: "BuildMart Wholesale", quantity: 400, unitPrice: 85, unit: "sheet", lockedSubtotal: 34000, currentMarketPrice: 88, priceLockRef: "PL-1736510000000" }),
    storage.createProjectItem({ projectId: project2.id, itemId: srv002.id, supplierId: null, itemName: "Project Management Services", supplierName: null, quantity: 300, unitPrice: 120, unit: "hours", lockedSubtotal: 36000, currentMarketPrice: 120, priceLockRef: "PL-1736510000000" }),
  ]);

  await Promise.all([
    storage.createProjectMilestone({ projectId: project1.id, name: "Foundation Complete", description: "All foundation work and ground floor structural elements", percentage: 25, expectedDate: "2025-04-01", status: "completed", completedDate: "2025-03-28" }),
    storage.createProjectMilestone({ projectId: project1.id, name: "Structural Frame", description: "Steel framework and core structure for floors 5-12", percentage: 50, expectedDate: "2025-06-01", status: "in_progress" }),
    storage.createProjectMilestone({ projectId: project1.id, name: "MEP Installation", description: "Mechanical, electrical and plumbing systems", percentage: 75, expectedDate: "2025-08-01", status: "pending" }),
    storage.createProjectMilestone({ projectId: project1.id, name: "Final Handover", description: "Finishing touches, inspections, and client handover", percentage: 100, expectedDate: "2025-10-01", status: "pending" }),
  ]);

  await Promise.all([
    storage.createProjectMilestone({ projectId: project2.id, name: "Demolition Complete", description: "Controlled demolition and site preparation", percentage: 20, expectedDate: "2025-02-15", status: "completed", completedDate: "2025-02-12" }),
    storage.createProjectMilestone({ projectId: project2.id, name: "Structural Work", description: "New walls, floors, and ceiling modifications", percentage: 50, expectedDate: "2025-04-01", status: "in_progress" }),
    storage.createProjectMilestone({ projectId: project2.id, name: "Interior Fit-Out", description: "Office partitions, flooring, painting", percentage: 80, expectedDate: "2025-06-01", status: "pending" }),
    storage.createProjectMilestone({ projectId: project2.id, name: "Handover", description: "Final inspection and handover", percentage: 100, expectedDate: "2025-07-15", status: "pending" }),
  ]);

  const [emp1, emp2, emp3] = await Promise.all([
    storage.createEmployee({ name: "Khalid Al-Mansoori", role: "Senior Project Manager", department: "Projects", email: "khalid@visiontech.ae", employmentType: "full_time", monthlySalary: 25000, benefitsOverheadPct: 15, standardHoursPerMonth: 160 }),
    storage.createEmployee({ name: "Priya Sharma", role: "Structural Engineer", department: "Engineering", email: "priya@visiontech.ae", employmentType: "full_time", monthlySalary: 18000, benefitsOverheadPct: 15, standardHoursPerMonth: 160 }),
    storage.createEmployee({ name: "James Mitchell", role: "Site Supervisor", department: "Operations", email: "james@visiontech.ae", employmentType: "full_time", monthlySalary: 15000, benefitsOverheadPct: 12, standardHoursPerMonth: 160 }),
  ]);

  await Promise.all([
    storage.createAllocation({ employeeId: emp1.id, projectId: project1.id, contributionPct: 60, roleInProject: "Project Lead", startDate: "2025-02-01", monthlyCost: 17250 }),
    storage.createAllocation({ employeeId: emp1.id, projectId: project2.id, contributionPct: 40, roleInProject: "Oversight Manager", startDate: "2025-01-15", monthlyCost: 11500 }),
    storage.createAllocation({ employeeId: emp2.id, projectId: project1.id, contributionPct: 80, roleInProject: "Lead Engineer", startDate: "2025-02-01", monthlyCost: 16560 }),
    storage.createAllocation({ employeeId: emp3.id, projectId: project1.id, contributionPct: 50, roleInProject: "Site Lead", startDate: "2025-02-01", monthlyCost: 8400 }),
    storage.createAllocation({ employeeId: emp3.id, projectId: project2.id, contributionPct: 50, roleInProject: "Site Supervisor", startDate: "2025-01-15", monthlyCost: 8400 }),
  ]);

  await Promise.all([
    storage.createActivity({ type: "deal_created", description: 'New deal "Marina Tower Fit-Out" created for Acme Corporation', entityType: "deal", entityId: deal1.id, userId: "admin" }),
    storage.createActivity({ type: "deal_approved", description: 'Deal "Marina Tower Fit-Out" approved and converted to project', entityType: "project", entityId: project1.id, userId: "admin" }),
    storage.createActivity({ type: "deal_created", description: 'New deal "Global HQ Renovation" created for Global Enterprises', entityType: "deal", entityId: deal2.id, userId: "admin" }),
    storage.createActivity({ type: "deal_approved", description: 'Deal "Global HQ Renovation" approved and converted to project', entityType: "project", entityId: project2.id, userId: "admin" }),
    storage.createActivity({ type: "milestone_completed", description: 'Milestone "Foundation Complete" marked as done for Marina Tower Fit-Out', entityType: "project", entityId: project1.id, userId: "admin" }),
    storage.createActivity({ type: "milestone_completed", description: 'Milestone "Demolition Complete" marked as done for Global HQ Renovation', entityType: "project", entityId: project2.id, userId: "admin" }),
    storage.createActivity({ type: "deal_created", description: 'New deal "Meridian Villa Complex" created for Meridian Properties', entityType: "deal", entityId: deal3.id, userId: "admin" }),
    storage.createActivity({ type: "client_added", description: 'New client "Pinnacle Industries" added to the system', entityType: "client", entityId: pinnacle.id, userId: "admin" }),
  ]);

  console.log("Database seeded successfully.");
}
