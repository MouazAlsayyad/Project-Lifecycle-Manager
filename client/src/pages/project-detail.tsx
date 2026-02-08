import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useParams } from "wouter";
import { z } from "zod";
import {
  ArrowLeft,
  Lock,
  DollarSign,
  TrendingUp,
  ArrowUp,
  ArrowDown,
  Minus,
  Calendar,
  CheckCircle,
  Users,
  FolderKanban,
  BarChart3,
  Trash2,
  CircleCheck,
  PauseCircle,
  Play,
} from "lucide-react";
import type { Project, ProjectItem, ProjectMilestone, Allocation, Client, Employee } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { formatDate } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function formatCurrency(value: number | null | undefined): string {
  if (value == null) return "$0.00";
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getStatusBadge(status: string) {
  switch (status) {
    case "active":
      return <Badge variant="default" data-testid="badge-project-status">Active</Badge>;
    case "on_hold":
      return <Badge variant="secondary" data-testid="badge-project-status">On Hold</Badge>;
    case "completed":
      return <Badge variant="default" className="bg-emerald-600 text-white no-default-hover-elevate" data-testid="badge-project-status">Completed</Badge>;
    case "cancelled":
      return <Badge variant="destructive" data-testid="badge-project-status">Cancelled</Badge>;
    default:
      return <Badge variant="secondary" data-testid="badge-project-status">{status}</Badge>;
  }
}

function getMilestoneBadge(status: string) {
  switch (status) {
    case "pending":
      return <Badge variant="secondary" data-testid="badge-milestone-status">Pending</Badge>;
    case "in_progress":
      return <Badge variant="default" data-testid="badge-milestone-status">In Progress</Badge>;
    case "completed":
      return <Badge variant="default" className="bg-emerald-600 text-white no-default-hover-elevate" data-testid="badge-milestone-status">Completed</Badge>;
    case "overdue":
      return <Badge variant="destructive" data-testid="badge-milestone-status">Overdue</Badge>;
    default:
      return <Badge variant="secondary" data-testid="badge-milestone-status">{status}</Badge>;
  }
}

const allocationFormSchema = z.object({
  employeeId: z.string().min(1, "Select an employee"),
  contributionPct: z.number().min(1, "Must be at least 1%").max(100, "Cannot exceed 100%"),
  roleInProject: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

type AllocationFormValues = z.infer<typeof allocationFormSchema>;

export default function ProjectDetail() {
  const params = useParams<{ id: string }>();
  const { toast } = useToast();
  const projectId = params.id;
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);

  const { data: project, isLoading: projectLoading } = useQuery<Project>({
    queryKey: ["/api/projects", projectId],
  });

  const { data: projectItems } = useQuery<ProjectItem[]>({
    queryKey: ["/api/projects", projectId, "items"],
  });

  const { data: milestones } = useQuery<ProjectMilestone[]>({
    queryKey: ["/api/projects", projectId, "milestones"],
  });

  const { data: allocations } = useQuery<Allocation[]>({
    queryKey: ["/api/projects", projectId, "allocations"],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: employees } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  const allocationForm = useForm<AllocationFormValues>({
    resolver: zodResolver(allocationFormSchema),
    defaultValues: {
      employeeId: "",
      contributionPct: 50,
      roleInProject: "",
      startDate: "",
      endDate: "",
    },
  });

  const createAllocationMutation = useMutation({
    mutationFn: (data: AllocationFormValues) => {
      const selectedEmployee = employees?.find((e) => e.id === data.employeeId);
      const monthlyCost = selectedEmployee
        ? (selectedEmployee.monthlySalary * (1 + (selectedEmployee.benefitsOverheadPct ?? 0) / 100) * data.contributionPct) / 100
        : 0;
      return apiRequest("POST", "/api/allocations", {
        ...data,
        projectId,
        monthlyCost: Math.round(monthlyCost * 100) / 100,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "allocations"] });
      toast({ title: "Employee assigned successfully" });
      setAssignDialogOpen(false);
      allocationForm.reset({ employeeId: "", contributionPct: 50, roleInProject: "", startDate: "", endDate: "" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to assign employee", description: error.message, variant: "destructive" });
    },
  });

  const deleteAllocationMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/allocations/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "allocations"] });
      toast({ title: "Employee removed from project" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to remove employee", description: error.message, variant: "destructive" });
    },
  });

  const updateProjectStatusMutation = useMutation({
    mutationFn: (newStatus: string) =>
      apiRequest("PATCH", `/api/projects/${projectId}`, { status: newStatus }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Project status updated" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update project status", description: error.message, variant: "destructive" });
    },
  });

  const completeMilestoneMutation = useMutation({
    mutationFn: (milestoneId: string) =>
      apiRequest("PATCH", `/api/project-milestones/${milestoneId}`, {
        status: "completed",
        completedDate: new Date().toISOString().split("T")[0],
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "milestones"] });
      toast({ title: "Milestone marked as completed" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update milestone", description: error.message, variant: "destructive" });
    },
  });

  const clientMap = useMemo(() => {
    const map = new Map<string, string>();
    clients?.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [clients]);

  const employeeMap = useMemo(() => {
    const map = new Map<string, Employee>();
    employees?.forEach((e) => map.set(e.id, e));
    return map;
  }, [employees]);

  const budgetSummary = useMemo(() => {
    if (!projectItems) return null;
    const lockedBudget = projectItems.reduce((sum, item) => sum + (item.lockedSubtotal ?? 0), 0);
    const currentMarketValue = projectItems.reduce(
      (sum, item) => sum + (item.quantity * (item.currentMarketPrice ?? item.unitPrice)),
      0
    );
    const difference = currentMarketValue - lockedBudget;
    const percentDiff = lockedBudget > 0 ? (difference / lockedBudget) * 100 : 0;
    return { lockedBudget, currentMarketValue, difference, percentDiff };
  }, [projectItems]);

  if (projectLoading) {
    return (
      <div className="p-6 space-y-6" data-testid="loading-skeleton">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-6 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="p-6 flex flex-col items-center justify-center py-16 text-muted-foreground" data-testid="empty-state">
        <FolderKanban className="h-12 w-12 mb-4" />
        <p className="text-lg font-medium">Project not found</p>
        <Link href="/projects">
          <Button variant="outline" className="mt-4" data-testid="button-back-projects">
            Back to Projects
          </Button>
        </Link>
      </div>
    );
  }

  const totalBudget = project.totalBudget ?? 0;
  const actualSpent = project.actualSpent ?? 0;
  const remaining = totalBudget - actualSpent;
  const budgetUsage = totalBudget > 0 ? (actualSpent / totalBudget) * 100 : 0;

  return (
    <div className="p-6 space-y-6">
      <div className="space-y-2">
        <Link href="/projects">
          <Button variant="ghost" size="sm" data-testid="button-back-projects">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Projects
          </Button>
        </Link>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold" data-testid="text-project-name">{project.name}</h1>
            {getStatusBadge(project.status)}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {project.status === "active" && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => updateProjectStatusMutation.mutate("on_hold")}
                  disabled={updateProjectStatusMutation.isPending}
                  data-testid="button-pause-project"
                >
                  <PauseCircle className="mr-2 h-4 w-4" />
                  Put On Hold
                </Button>
                <Button
                  size="sm"
                  onClick={() => updateProjectStatusMutation.mutate("completed")}
                  disabled={updateProjectStatusMutation.isPending}
                  data-testid="button-complete-project"
                >
                  <CircleCheck className="mr-2 h-4 w-4" />
                  Mark Completed
                </Button>
              </>
            )}
            {project.status === "on_hold" && (
              <Button
                size="sm"
                onClick={() => updateProjectStatusMutation.mutate("active")}
                disabled={updateProjectStatusMutation.isPending}
                data-testid="button-resume-project"
              >
                <Play className="mr-2 h-4 w-4" />
                Resume Project
              </Button>
            )}
            {project.status === "completed" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => updateProjectStatusMutation.mutate("active")}
                disabled={updateProjectStatusMutation.isPending}
                data-testid="button-reopen-project"
              >
                <Play className="mr-2 h-4 w-4" />
                Reopen Project
              </Button>
            )}
          </div>
        </div>
        <p className="text-muted-foreground" data-testid="text-project-subtitle">
          {clientMap.get(project.clientId) ?? "Unknown Client"}
          {project.managedBy ? ` \u00B7 Managed by ${project.managedBy}` : ""}
        </p>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap" data-testid="tabs-project-detail">
          <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
          <TabsTrigger value="budget" data-testid="tab-budget">Budget & Items</TabsTrigger>
          <TabsTrigger value="milestones" data-testid="tab-milestones">Milestones</TabsTrigger>
          <TabsTrigger value="team" data-testid="tab-team">Team & Resources</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card data-testid="card-total-budget">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2 space-y-0">
                <CardDescription>Total Budget (Locked)</CardDescription>
                <Lock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold" data-testid="text-total-budget">
                  {formatCurrency(totalBudget)}
                </div>
              </CardContent>
            </Card>

            <Card data-testid="card-actual-spent">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2 space-y-0">
                <CardDescription>Actual Spent</CardDescription>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold" data-testid="text-actual-spent">
                  {formatCurrency(actualSpent)}
                </div>
              </CardContent>
            </Card>

            <Card data-testid="card-remaining">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2 space-y-0">
                <CardDescription>Remaining Budget</CardDescription>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div
                  className={`text-2xl font-bold ${remaining >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
                  data-testid="text-remaining-budget"
                >
                  {formatCurrency(remaining)}
                </div>
              </CardContent>
            </Card>

            <Card data-testid="card-budget-usage">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2 space-y-0">
                <CardDescription>Budget Usage</CardDescription>
                <BarChart3 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-2xl font-bold" data-testid="text-budget-usage">
                  {budgetUsage.toFixed(1)}%
                </div>
                <Progress value={Math.min(budgetUsage, 100)} className="h-2" data-testid="progress-budget-usage" />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Project Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="text-muted-foreground">Start Date</span>
                  <p className="font-medium" data-testid="text-start-date">{formatDate(project.startDate)}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">End Date</span>
                  <p className="font-medium" data-testid="text-end-date">{formatDate(project.endDate)}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Deal Reference</span>
                  <p className="font-medium" data-testid="text-deal-ref">
                    <Link href={`/deals/${project.dealId}`}>
                      <span className="hover:underline cursor-pointer">{project.dealId}</span>
                    </Link>
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Status</span>
                  <div className="mt-1">{getStatusBadge(project.status)}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="budget" className="mt-4 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Locked Budget Composition</CardTitle>
              <CardDescription>Items locked at deal approval with price comparison</CardDescription>
            </CardHeader>
            <CardContent>
              {!projectItems || projectItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted-foreground" data-testid="empty-state-items">
                  <DollarSign className="h-10 w-10 mb-3" />
                  <p className="text-sm">No budget items found for this project.</p>
                </div>
              ) : (
                <>
                  <div className="overflow-auto">
                    <Table data-testid="table-budget-items">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Item Name</TableHead>
                          <TableHead>Supplier</TableHead>
                          <TableHead className="text-right">Qty</TableHead>
                          <TableHead>Unit</TableHead>
                          <TableHead className="text-right">Locked Price</TableHead>
                          <TableHead className="text-right">Current Price</TableHead>
                          <TableHead className="text-right">Variance</TableHead>
                          <TableHead className="text-right">Locked Subtotal</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {projectItems.map((item) => {
                          const currentPrice = item.currentMarketPrice ?? item.unitPrice;
                          const variance = item.unitPrice > 0
                            ? ((currentPrice - item.unitPrice) / item.unitPrice) * 100
                            : 0;
                          const varianceAbs = Math.abs(variance);

                          return (
                            <TableRow key={item.id} data-testid={`row-item-${item.id}`}>
                              <TableCell className="font-medium" data-testid={`text-item-name-${item.id}`}>
                                {item.itemName}
                              </TableCell>
                              <TableCell className="text-muted-foreground" data-testid={`text-item-supplier-${item.id}`}>
                                {item.supplierName ?? "-"}
                              </TableCell>
                              <TableCell className="text-right" data-testid={`text-item-qty-${item.id}`}>
                                {item.quantity}
                              </TableCell>
                              <TableCell>{item.unit}</TableCell>
                              <TableCell className="text-right" data-testid={`text-item-locked-price-${item.id}`}>
                                {formatCurrency(item.unitPrice)}
                              </TableCell>
                              <TableCell className="text-right" data-testid={`text-item-current-price-${item.id}`}>
                                {formatCurrency(currentPrice)}
                              </TableCell>
                              <TableCell className="text-right" data-testid={`text-item-variance-${item.id}`}>
                                {variance === 0 ? (
                                  <span className="flex items-center justify-end gap-1 text-muted-foreground">
                                    <Minus className="h-3.5 w-3.5" />
                                    0%
                                  </span>
                                ) : variance > 0 ? (
                                  <span className="flex items-center justify-end gap-1 text-emerald-600 dark:text-emerald-400">
                                    <ArrowUp className="h-3.5 w-3.5" />
                                    +{varianceAbs.toFixed(1)}%
                                  </span>
                                ) : (
                                  <span className="flex items-center justify-end gap-1 text-red-600 dark:text-red-400">
                                    <ArrowDown className="h-3.5 w-3.5" />
                                    -{varianceAbs.toFixed(1)}%
                                  </span>
                                )}
                              </TableCell>
                              <TableCell className="text-right font-medium" data-testid={`text-item-subtotal-${item.id}`}>
                                {formatCurrency(item.lockedSubtotal)}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>

                  {budgetSummary && (
                    <>
                      <Separator className="my-4" />
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">Project Budget (Locked)</span>
                          <span className="font-semibold" data-testid="text-summary-locked-budget">
                            {formatCurrency(budgetSummary.lockedBudget)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">Current Market Value</span>
                          <span className="font-semibold" data-testid="text-summary-market-value">
                            {formatCurrency(budgetSummary.currentMarketValue)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">Difference</span>
                          <span
                            className={`font-semibold ${budgetSummary.difference >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}
                            data-testid="text-summary-difference"
                          >
                            {budgetSummary.difference >= 0 ? "+" : ""}
                            {formatCurrency(budgetSummary.difference)} ({budgetSummary.percentDiff >= 0 ? "+" : ""}
                            {budgetSummary.percentDiff.toFixed(1)}%)
                          </span>
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {budgetSummary && (
            <Card className={budgetSummary.difference >= 0 ? "border-emerald-200 dark:border-emerald-800" : "border-amber-200 dark:border-amber-800"} data-testid="card-price-lock-info">
              <CardContent className="flex items-start gap-4 p-6">
                <Lock className="h-6 w-6 shrink-0 mt-0.5 text-muted-foreground" />
                <div className="space-y-1">
                  <p className="font-medium">
                    Your project is protected: You are charged based on locked prices, not current market prices.
                  </p>
                  {budgetSummary.difference > 0 ? (
                    <p className="text-sm text-emerald-600 dark:text-emerald-400" data-testid="text-savings-message">
                      Cost Savings: {formatCurrency(budgetSummary.difference)} due to price lock
                    </p>
                  ) : budgetSummary.difference < 0 ? (
                    <p className="text-sm text-amber-600 dark:text-amber-400" data-testid="text-savings-message">
                      Market price has decreased. Consider reviewing with procurement.
                    </p>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="milestones" className="mt-4 space-y-4">
          {!milestones || milestones.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground" data-testid="empty-state-milestones">
              <CheckCircle className="h-12 w-12 mb-4" />
              <p className="text-lg font-medium">No milestones yet</p>
              <p className="text-sm">Milestones are created from deal milestones when the deal is approved.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {milestones.map((milestone) => (
                <Card key={milestone.id} data-testid={`card-milestone-${milestone.id}`}>
                  <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <CardTitle className="text-base" data-testid={`text-milestone-name-${milestone.id}`}>
                        {milestone.name}
                      </CardTitle>
                      {milestone.description && (
                        <CardDescription data-testid={`text-milestone-desc-${milestone.id}`}>
                          {milestone.description}
                        </CardDescription>
                      )}
                    </div>
                    {getMilestoneBadge(milestone.status)}
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    {milestone.percentage != null && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Percentage</span>
                        <span className="font-medium" data-testid={`text-milestone-pct-${milestone.id}`}>
                          {milestone.percentage}%
                        </span>
                      </div>
                    )}
                    {milestone.expectedDate && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Expected Date</span>
                        <span className="font-medium flex items-center gap-1" data-testid={`text-milestone-date-${milestone.id}`}>
                          <Calendar className="h-3.5 w-3.5" />
                          {formatDate(milestone.expectedDate)}
                        </span>
                      </div>
                    )}
                    {milestone.completedDate && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Completed Date</span>
                        <span className="font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1" data-testid={`text-milestone-completed-${milestone.id}`}>
                          <CheckCircle className="h-3.5 w-3.5" />
                          {formatDate(milestone.completedDate)}
                        </span>
                      </div>
                    )}
                    {(milestone.status === "pending" || milestone.status === "in_progress") && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-2"
                        onClick={() => completeMilestoneMutation.mutate(milestone.id)}
                        disabled={completeMilestoneMutation.isPending}
                        data-testid={`button-complete-milestone-${milestone.id}`}
                      >
                        <CheckCircle className="mr-2 h-4 w-4" />
                        {completeMilestoneMutation.isPending ? "Updating..." : "Mark Complete"}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="team" className="mt-4 space-y-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h2 className="text-lg font-semibold">Team & Resources</h2>
              <p className="text-sm text-muted-foreground">Project team allocations</p>
            </div>
            <Button
              onClick={() => setAssignDialogOpen(true)}
              data-testid="button-assign-employee"
            >
              <Users className="mr-2 h-4 w-4" />
              Assign Employee
            </Button>
          </div>

          {!allocations || allocations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground" data-testid="empty-state-team">
              <Users className="h-12 w-12 mb-4" />
              <p className="text-lg font-medium">No team members assigned yet</p>
              <p className="text-sm">Use the assign button to add team members to this project.</p>
            </div>
          ) : (
            <Card>
              <CardContent className="p-0">
                <Table data-testid="table-allocations">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee Name</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead className="text-right">Contribution %</TableHead>
                      <TableHead className="text-right">Monthly Cost</TableHead>
                      <TableHead>Period</TableHead>
                      <TableHead className="w-[60px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allocations.map((allocation) => {
                      const employee = employeeMap.get(allocation.employeeId);
                      return (
                        <TableRow key={allocation.id} data-testid={`row-allocation-${allocation.id}`}>
                          <TableCell className="font-medium" data-testid={`text-allocation-name-${allocation.id}`}>
                            {employee?.name ?? "Unknown"}
                          </TableCell>
                          <TableCell className="text-muted-foreground" data-testid={`text-allocation-role-${allocation.id}`}>
                            {allocation.roleInProject ?? employee?.role ?? "-"}
                          </TableCell>
                          <TableCell className="text-right" data-testid={`text-allocation-pct-${allocation.id}`}>
                            {allocation.contributionPct}%
                          </TableCell>
                          <TableCell className="text-right" data-testid={`text-allocation-cost-${allocation.id}`}>
                            {formatCurrency(allocation.monthlyCost)}
                          </TableCell>
                          <TableCell className="text-muted-foreground" data-testid={`text-allocation-period-${allocation.id}`}>
                            {formatDate(allocation.startDate)}
                            {allocation.endDate ? ` - ${formatDate(allocation.endDate)}` : ""}
                          </TableCell>
                          <TableCell>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => deleteAllocationMutation.mutate(allocation.id)}
                              disabled={deleteAllocationMutation.isPending}
                              data-testid={`button-remove-allocation-${allocation.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={assignDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setAssignDialogOpen(false);
          allocationForm.reset({ employeeId: "", contributionPct: 50, roleInProject: "", startDate: "", endDate: "" });
        }
      }}>
        <DialogContent data-testid="dialog-assign-employee">
          <DialogHeader>
            <DialogTitle data-testid="text-dialog-title">Assign Employee</DialogTitle>
            <DialogDescription>
              Add a team member to this project with their contribution percentage and role.
            </DialogDescription>
          </DialogHeader>
          <Form {...allocationForm}>
            <form onSubmit={allocationForm.handleSubmit((data) => createAllocationMutation.mutate(data))} className="space-y-4">
              <FormField
                control={allocationForm.control}
                name="employeeId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Employee</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-employee">
                          <SelectValue placeholder="Select an employee" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {employees?.filter((e) => e.isActive).map((emp) => (
                          <SelectItem key={emp.id} value={emp.id} data-testid={`option-employee-${emp.id}`}>
                            {emp.name} - {emp.role}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={allocationForm.control}
                  name="contributionPct"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Contribution %</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={1}
                          max={100}
                          {...field}
                          onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                          data-testid="input-contribution-pct"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={allocationForm.control}
                  name="roleInProject"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Role in Project</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Lead Engineer" {...field} value={field.value ?? ""} data-testid="input-role-in-project" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={allocationForm.control}
                  name="startDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Start Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} value={field.value ?? ""} data-testid="input-allocation-start-date" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={allocationForm.control}
                  name="endDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>End Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} value={field.value ?? ""} data-testid="input-allocation-end-date" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setAssignDialogOpen(false)} data-testid="button-cancel-assign">
                  Cancel
                </Button>
                <Button type="submit" disabled={createAllocationMutation.isPending} data-testid="button-submit-assign">
                  {createAllocationMutation.isPending ? "Assigning..." : "Assign Employee"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
