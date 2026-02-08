import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Pencil, Trash2, UserCog, Eye, CheckCircle, AlertTriangle } from "lucide-react";
import type { Employee, Allocation, Project } from "@shared/schema";
import { insertEmployeeSchema } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { formatDate } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type InsertEmployee = {
  name: string;
  role: string;
  department?: string | null;
  email?: string | null;
  employmentType: string;
  monthlySalary: number;
  benefitsOverheadPct: number;
  standardHoursPerMonth: number;
  isActive: boolean;
};

function formatCurrency(value: number): string {
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getEmploymentTypeBadge(type: string) {
  switch (type) {
    case "full_time":
      return <Badge variant="default" data-testid="badge-employment-type">Full Time</Badge>;
    case "part_time":
      return <Badge variant="secondary" data-testid="badge-employment-type">Part Time</Badge>;
    case "contractor":
      return <Badge variant="outline" data-testid="badge-employment-type">Contractor</Badge>;
    default:
      return <Badge variant="default" data-testid="badge-employment-type">{type}</Badge>;
  }
}

function getEmploymentTypeLabel(type: string) {
  switch (type) {
    case "full_time": return "Full Time";
    case "part_time": return "Part Time";
    case "contractor": return "Contractor";
    default: return type;
  }
}

function CapacityIndicator({ totalPct }: { totalPct: number }) {
  const clamped = Math.min(totalPct, 100);

  if (totalPct > 100) {
    return (
      <div className="space-y-2">
        <Progress value={100} className="[&>div]:bg-red-500" />
        <div className="flex items-center gap-1 text-sm text-red-600 dark:text-red-400">
          <AlertTriangle className="h-4 w-4" />
          <span>Over-allocated ({totalPct.toFixed(0)}%)</span>
        </div>
      </div>
    );
  }
  if (totalPct === 100) {
    return (
      <div className="space-y-2">
        <Progress value={100} className="[&>div]:bg-green-500" />
        <div className="flex items-center gap-1 text-sm text-green-600 dark:text-green-400">
          <CheckCircle className="h-4 w-4" />
          <span>Fully Allocated</span>
        </div>
      </div>
    );
  }
  if (totalPct >= 85) {
    return (
      <div className="space-y-2">
        <Progress value={clamped} className="[&>div]:bg-amber-500" />
        <p className="text-sm text-amber-600 dark:text-amber-400">Near capacity ({totalPct.toFixed(0)}%)</p>
      </div>
    );
  }
  if (totalPct >= 75) {
    return (
      <div className="space-y-2">
        <Progress value={clamped} />
        <p className="text-sm text-muted-foreground">Optimal ({totalPct.toFixed(0)}%)</p>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <Progress value={clamped} className="[&>div]:bg-green-500" />
      <p className="text-sm text-green-600 dark:text-green-400">Under-utilized ({totalPct.toFixed(0)}%)</p>
    </div>
  );
}

export default function Employees() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [deletingEmployee, setDeletingEmployee] = useState<Employee | null>(null);
  const [detailEmployee, setDetailEmployee] = useState<Employee | null>(null);

  const { data: employees, isLoading } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  const { data: projects } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const { data: allocations } = useQuery<Allocation[]>({
    queryKey: ["/api/employees", detailEmployee?.id, "allocations"],
    enabled: !!detailEmployee,
  });

  const form = useForm<InsertEmployee>({
    resolver: zodResolver(insertEmployeeSchema),
    defaultValues: {
      name: "",
      role: "",
      department: "",
      email: "",
      employmentType: "full_time",
      monthlySalary: 0,
      benefitsOverheadPct: 30,
      standardHoursPerMonth: 160,
      isActive: true,
    },
  });

  const watchSalary = form.watch("monthlySalary");
  const watchOverhead = form.watch("benefitsOverheadPct");
  const watchHours = form.watch("standardHoursPerMonth");

  const formPreview = useMemo(() => {
    const salary = Number(watchSalary) || 0;
    const overhead = Number(watchOverhead) || 0;
    const hours = Number(watchHours) || 160;
    const burdenedCost = salary * (1 + overhead / 100);
    const hourlyRate = hours > 0 ? burdenedCost / hours : 0;
    return { burdenedCost, hourlyRate };
  }, [watchSalary, watchOverhead, watchHours]);

  const createMutation = useMutation({
    mutationFn: (data: InsertEmployee) => apiRequest("POST", "/api/employees", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      toast({ title: "Employee created successfully" });
      closeDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Failed to create employee", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: InsertEmployee) =>
      apiRequest("PATCH", `/api/employees/${editingEmployee!.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      toast({ title: "Employee updated successfully" });
      closeDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update employee", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/employees/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      toast({ title: "Employee deleted successfully" });
      setDeletingEmployee(null);
    },
    onError: (error: Error) => {
      toast({ title: "Failed to delete employee", description: error.message, variant: "destructive" });
    },
  });

  function closeDialog() {
    setDialogOpen(false);
    setEditingEmployee(null);
    form.reset({
      name: "",
      role: "",
      department: "",
      email: "",
      employmentType: "full_time",
      monthlySalary: 0,
      benefitsOverheadPct: 30,
      standardHoursPerMonth: 160,
      isActive: true,
    });
  }

  function openAddDialog() {
    setEditingEmployee(null);
    form.reset({
      name: "",
      role: "",
      department: "",
      email: "",
      employmentType: "full_time",
      monthlySalary: 0,
      benefitsOverheadPct: 30,
      standardHoursPerMonth: 160,
      isActive: true,
    });
    setDialogOpen(true);
  }

  function openEditDialog(emp: Employee) {
    setEditingEmployee(emp);
    form.reset({
      name: emp.name,
      role: emp.role,
      department: emp.department ?? "",
      email: emp.email ?? "",
      employmentType: emp.employmentType,
      monthlySalary: emp.monthlySalary,
      benefitsOverheadPct: emp.benefitsOverheadPct ?? 30,
      standardHoursPerMonth: emp.standardHoursPerMonth ?? 160,
      isActive: emp.isActive ?? true,
    });
    setDialogOpen(true);
  }

  function onSubmit(data: InsertEmployee) {
    const payload = {
      ...data,
      monthlySalary: Number(data.monthlySalary),
      benefitsOverheadPct: Number(data.benefitsOverheadPct),
      standardHoursPerMonth: Number(data.standardHoursPerMonth),
    };
    if (editingEmployee) {
      updateMutation.mutate(payload);
    } else {
      createMutation.mutate(payload);
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending;

  const detailFinancials = useMemo(() => {
    if (!detailEmployee) return null;
    const salary = detailEmployee.monthlySalary;
    const overhead = detailEmployee.benefitsOverheadPct ?? 0;
    const hours = detailEmployee.standardHoursPerMonth ?? 160;
    const burdenedCost = salary * (1 + overhead / 100);
    const hourlyRate = hours > 0 ? burdenedCost / hours : 0;
    return { burdenedCost, hourlyRate };
  }, [detailEmployee]);

  const allocationSummary = useMemo(() => {
    if (!allocations) return { totalPct: 0, totalCost: 0 };
    const totalPct = allocations.reduce((sum, a) => sum + (a.contributionPct ?? 0), 0);
    const totalCost = allocations.reduce((sum, a) => sum + (a.monthlyCost ?? 0), 0);
    return { totalPct, totalCost };
  }, [allocations]);

  const projectMap = useMemo(() => {
    if (!projects) return new Map<string, string>();
    const map = new Map<string, string>();
    projects.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [projects]);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Employees</h1>
          <p className="text-muted-foreground" data-testid="text-page-subtitle">
            Manage team members and resource allocation
          </p>
        </div>
        <Button onClick={openAddDialog} data-testid="button-add-employee">
          <Plus className="mr-2 h-4 w-4" />
          Add Employee
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="loading-skeleton">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-4 w-24 mt-1" />
              </CardHeader>
              <CardContent className="space-y-3">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-16 w-full" />
              </CardContent>
              <CardFooter>
                <Skeleton className="h-8 w-full" />
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : !employees || employees.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground" data-testid="empty-state">
          <UserCog className="h-12 w-12 mb-4" />
          <p className="text-lg font-medium">No employees added yet</p>
          <p className="text-sm">Add your first employee to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {employees.map((emp) => {
            const burdenedCost = emp.monthlySalary * (1 + (emp.benefitsOverheadPct ?? 0) / 100);
            const hourlyRate = (emp.standardHoursPerMonth ?? 160) > 0
              ? burdenedCost / (emp.standardHoursPerMonth ?? 160)
              : 0;

            return (
              <Card key={emp.id} data-testid={`card-employee-${emp.id}`}>
                <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-3">
                  <div className="space-y-1 min-w-0">
                    <CardTitle className="text-base" data-testid={`text-employee-name-${emp.id}`}>
                      {emp.name}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground" data-testid={`text-employee-role-${emp.id}`}>
                      {emp.role}{emp.department ? ` · ${emp.department}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {getEmploymentTypeBadge(emp.employmentType)}
                    <Badge
                      variant={emp.isActive ? "default" : "secondary"}
                      data-testid={`badge-status-${emp.id}`}
                    >
                      {emp.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {emp.email && (
                    <p className="text-xs text-muted-foreground" data-testid={`text-employee-email-${emp.id}`}>
                      {emp.email}
                    </p>
                  )}
                  <div className="rounded-md border p-3 space-y-1 text-sm" data-testid={`section-financials-${emp.id}`}>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Monthly Salary</span>
                      <span>{formatCurrency(emp.monthlySalary)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Overhead</span>
                      <span>{emp.benefitsOverheadPct ?? 0}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Burdened Cost</span>
                      <span>{formatCurrency(burdenedCost)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Hourly Rate</span>
                      <span>{formatCurrency(hourlyRate)}</span>
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="flex items-center justify-end gap-1 flex-wrap">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDetailEmployee(emp)}
                    data-testid={`button-view-employee-${emp.id}`}
                  >
                    <Eye className="mr-1 h-4 w-4" />
                    View Details
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => openEditDialog(emp)}
                    data-testid={`button-edit-employee-${emp.id}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setDeletingEmployee(emp)}
                    data-testid={`button-delete-employee-${emp.id}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(open) => { if (!open) closeDialog(); }}>
        <DialogContent className="max-w-lg" data-testid="dialog-employee-form">
          <DialogHeader>
            <DialogTitle data-testid="text-dialog-title">
              {editingEmployee ? "Edit Employee" : "Add Employee"}
            </DialogTitle>
            <DialogDescription>
              {editingEmployee
                ? "Update the employee details below."
                : "Fill in the details to add a new employee."}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[70vh]">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pr-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input {...field} data-testid="input-employee-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="role"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Role</FormLabel>
                        <FormControl>
                          <Input {...field} data-testid="input-employee-role" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="department"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Department</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value ?? ""} data-testid="input-employee-department" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input type="email" {...field} value={field.value ?? ""} data-testid="input-employee-email" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="employmentType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Employment Type</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-employment-type">
                              <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="full_time">Full Time</SelectItem>
                            <SelectItem value="part_time">Part Time</SelectItem>
                            <SelectItem value="contractor">Contractor</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="monthlySalary"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Monthly Salary</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            {...field}
                            onChange={(e) => field.onChange(Number(e.target.value))}
                            data-testid="input-employee-salary"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="benefitsOverheadPct"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Overhead %</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            {...field}
                            onChange={(e) => field.onChange(Number(e.target.value))}
                            data-testid="input-employee-overhead"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="standardHoursPerMonth"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Hours/Month</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            {...field}
                            onChange={(e) => field.onChange(Number(e.target.value))}
                            data-testid="input-employee-hours"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem className="flex items-center gap-3">
                      <FormLabel className="mt-0">Active</FormLabel>
                      <FormControl>
                        <Switch
                          checked={field.value ?? true}
                          onCheckedChange={field.onChange}
                          data-testid="switch-employee-active"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Separator />

                <div className="rounded-md border p-3 space-y-1 text-sm" data-testid="section-form-preview">
                  <p className="font-medium text-muted-foreground mb-2">Cost Preview</p>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Burdened Monthly Cost</span>
                    <span>{formatCurrency(formPreview.burdenedCost)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Burdened Hourly Rate</span>
                    <span>{formatCurrency(formPreview.hourlyRate)}</span>
                  </div>
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={closeDialog}
                    data-testid="button-cancel-employee"
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isPending} data-testid="button-submit-employee">
                    {isPending
                      ? editingEmployee ? "Updating..." : "Creating..."
                      : editingEmployee ? "Update Employee" : "Add Employee"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      <Dialog open={!!detailEmployee} onOpenChange={(open) => { if (!open) setDetailEmployee(null); }}>
        <DialogContent className="max-w-2xl" data-testid="dialog-employee-detail">
          <DialogHeader>
            <DialogTitle data-testid="text-detail-title">Employee Details</DialogTitle>
            <DialogDescription>
              View employee information and project allocations.
            </DialogDescription>
          </DialogHeader>
          {detailEmployee && (
            <ScrollArea className="max-h-[70vh]">
              <div className="space-y-6 pr-4">
                <div className="space-y-2">
                  <h3 className="font-semibold">Employee Info</h3>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-muted-foreground">Name</span>
                      <p data-testid="text-detail-name">{detailEmployee.name}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Role</span>
                      <p data-testid="text-detail-role">{detailEmployee.role}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Department</span>
                      <p data-testid="text-detail-department">{detailEmployee.department ?? "-"}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Email</span>
                      <p data-testid="text-detail-email">{detailEmployee.email ?? "-"}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Employment Type</span>
                      <p data-testid="text-detail-employment-type">{getEmploymentTypeLabel(detailEmployee.employmentType)}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Status</span>
                      <p data-testid="text-detail-status">
                        <Badge variant={detailEmployee.isActive ? "default" : "secondary"}>
                          {detailEmployee.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </p>
                    </div>
                  </div>
                </div>

                <Separator />

                <div className="space-y-2">
                  <h3 className="font-semibold">Financial Summary</h3>
                  <Card>
                    <CardContent className="pt-4 space-y-1 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Monthly Salary</span>
                        <span data-testid="text-detail-salary">{formatCurrency(detailEmployee.monthlySalary)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Benefits Overhead</span>
                        <span data-testid="text-detail-overhead">{detailEmployee.benefitsOverheadPct ?? 0}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Total Burdened Cost</span>
                        <span className="font-medium" data-testid="text-detail-burdened-cost">
                          {detailFinancials ? formatCurrency(detailFinancials.burdenedCost) : "-"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Standard Hours/Month</span>
                        <span data-testid="text-detail-hours">{detailEmployee.standardHoursPerMonth ?? 160}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Burdened Hourly Rate</span>
                        <span className="font-medium" data-testid="text-detail-hourly-rate">
                          {detailFinancials ? formatCurrency(detailFinancials.hourlyRate) : "-"}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <Separator />

                <div className="space-y-3">
                  <h3 className="font-semibold">Project Allocations</h3>
                  {allocations && allocations.length > 0 ? (
                    <>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Project</TableHead>
                            <TableHead>Role</TableHead>
                            <TableHead>Contribution %</TableHead>
                            <TableHead>Monthly Cost</TableHead>
                            <TableHead>Period</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {allocations.map((alloc) => (
                            <TableRow key={alloc.id} data-testid={`row-allocation-${alloc.id}`}>
                              <TableCell data-testid={`text-alloc-project-${alloc.id}`}>
                                {projectMap.get(alloc.projectId) ?? alloc.projectId}
                              </TableCell>
                              <TableCell data-testid={`text-alloc-role-${alloc.id}`}>
                                {alloc.roleInProject ?? "-"}
                              </TableCell>
                              <TableCell data-testid={`text-alloc-pct-${alloc.id}`}>
                                {alloc.contributionPct}%
                              </TableCell>
                              <TableCell data-testid={`text-alloc-cost-${alloc.id}`}>
                                {alloc.monthlyCost != null ? formatCurrency(alloc.monthlyCost) : "-"}
                              </TableCell>
                              <TableCell data-testid={`text-alloc-period-${alloc.id}`}>
                                {formatDate(alloc.startDate)} - {formatDate(alloc.endDate)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>

                      <div className="rounded-md border p-3 space-y-3 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Total Allocation</span>
                          <span className="font-medium" data-testid="text-total-allocation-pct">
                            {allocationSummary.totalPct.toFixed(0)}%
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Total Monthly Cost</span>
                          <span className="font-medium" data-testid="text-total-allocation-cost">
                            {formatCurrency(allocationSummary.totalCost)}
                          </span>
                        </div>
                        <CapacityIndicator totalPct={allocationSummary.totalPct} />
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground py-4" data-testid="text-no-allocations">
                      No project allocations found.
                    </p>
                  )}
                </div>
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingEmployee} onOpenChange={(open) => { if (!open) setDeletingEmployee(null); }}>
        <AlertDialogContent data-testid="dialog-delete-confirmation">
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the employee "{deletingEmployee?.name}".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingEmployee && deleteMutation.mutate(deletingEmployee.id)}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
