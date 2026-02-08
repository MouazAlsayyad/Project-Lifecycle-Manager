import { useState, useMemo, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useLocation } from "wouter";
import { Plus, Pencil, Eye, Handshake, Calendar, DollarSign, User, GripVertical } from "lucide-react";
import { DragDropContext, Droppable, Draggable, type DropResult } from "@hello-pangea/dnd";
import type { Deal, InsertDeal, Client } from "@shared/schema";
import { insertDealSchema } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { formatDate } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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

const COLUMNS = [
  { id: "new", label: "New" },
  { id: "negotiation", label: "Negotiation" },
  { id: "internal_review", label: "Internal Review" },
  { id: "pending_approval", label: "Pending Approval" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
];

function formatCurrency(value: number | null | undefined): string {
  if (value == null) return "$0.00";
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getStatusColor(status: string): string {
  switch (status) {
    case "new": return "text-slate-600 dark:text-slate-400";
    case "negotiation": return "text-blue-600 dark:text-blue-400";
    case "internal_review": return "text-violet-600 dark:text-violet-400";
    case "pending_approval": return "text-amber-600 dark:text-amber-400";
    case "approved": return "text-emerald-600 dark:text-emerald-400";
    case "rejected": return "text-red-500 dark:text-red-400";
    default: return "text-muted-foreground";
  }
}

function getColumnHeaderAccent(status: string): string {
  switch (status) {
    case "new": return "bg-slate-500";
    case "negotiation": return "bg-blue-500";
    case "internal_review": return "bg-violet-500";
    case "pending_approval": return "bg-amber-500";
    case "approved": return "bg-emerald-500";
    case "rejected": return "bg-red-500";
    default: return "bg-muted-foreground";
  }
}

export default function Deals() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);

  const { data: deals, isLoading } = useQuery<Deal[]>({
    queryKey: ["/api/deals"],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const form = useForm<InsertDeal>({
    resolver: zodResolver(insertDealSchema),
    defaultValues: {
      title: "",
      clientId: "",
      description: "",
      status: "new",
      startDate: "",
      duration: "",
      managedBy: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: InsertDeal) => apiRequest("POST", "/api/deals", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
      toast({ title: "Deal created successfully" });
      closeDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Failed to create deal", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: InsertDeal) =>
      apiRequest("PATCH", `/api/deals/${editingDeal!.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
      toast({ title: "Deal updated successfully" });
      closeDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update deal", description: error.message, variant: "destructive" });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await apiRequest("PATCH", `/api/deals/${id}`, { status });
    },
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: ["/api/deals"] });
      const previous = queryClient.getQueryData<Deal[]>(["/api/deals"]);
      queryClient.setQueryData<Deal[]>(["/api/deals"], (old) =>
        old?.map((d) => (d.id === id ? { ...d, status } : d))
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["/api/deals"], context.previous);
      }
      toast({ title: "Failed to update deal status", variant: "destructive" });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
    },
  });

  const clientMap = useMemo(() => {
    const map = new Map<string, string>();
    clients?.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [clients]);

  const columnData = useMemo(() => {
    const groups: Record<string, Deal[]> = {};
    COLUMNS.forEach((col) => { groups[col.id] = []; });
    deals?.forEach((d) => {
      if (groups[d.status]) groups[d.status].push(d);
      else groups["new"].push(d);
    });
    return groups;
  }, [deals]);

  const onDragEnd = useCallback((result: DropResult) => {
    const { destination, draggableId } = result;
    if (!destination) return;
    const newStatus = destination.droppableId;
    const deal = deals?.find((d) => d.id === draggableId);
    if (!deal || deal.status === newStatus) return;
    updateStatusMutation.mutate({ id: draggableId, status: newStatus });
  }, [deals, updateStatusMutation]);

  function closeDialog() {
    setDialogOpen(false);
    setEditingDeal(null);
    form.reset({
      title: "",
      clientId: "",
      description: "",
      status: "new",
      startDate: "",
      duration: "",
      managedBy: "",
    });
  }

  function openAddDialog() {
    setEditingDeal(null);
    form.reset({
      title: "",
      clientId: "",
      description: "",
      status: "new",
      startDate: "",
      duration: "",
      managedBy: "",
    });
    setDialogOpen(true);
  }

  function openEditDialog(deal: Deal) {
    setEditingDeal(deal);
    form.reset({
      title: deal.title,
      clientId: deal.clientId,
      description: deal.description ?? "",
      status: deal.status,
      startDate: deal.startDate ?? "",
      duration: deal.duration ?? "",
      managedBy: deal.managedBy ?? "",
    });
    setDialogOpen(true);
  }

  function onSubmit(data: InsertDeal) {
    if (editingDeal) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending;

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="flex gap-4 overflow-x-auto">
          {COLUMNS.map((col) => (
            <Skeleton key={col.id} className="h-[500px] w-64 shrink-0" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 h-full flex flex-col">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Deals</h1>
          <p className="text-muted-foreground" data-testid="text-page-subtitle">
            Manage agreements and proposals
          </p>
        </div>
        <Button onClick={openAddDialog} data-testid="button-create-deal">
          <Plus className="mr-2 h-4 w-4" />
          New Deal
        </Button>
      </div>

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-4 overflow-x-auto flex-1 pb-4" data-testid="kanban-board">
          {COLUMNS.map((column) => {
            const items = columnData[column.id] || [];
            return (
              <div
                key={column.id}
                className="flex flex-col w-64 shrink-0"
                data-testid={`column-${column.id}`}
              >
                <div className="flex items-center gap-2 mb-3 px-1">
                  <div className={`h-2 w-2 rounded-full ${getColumnHeaderAccent(column.id)}`} />
                  <span className={`text-xs font-semibold uppercase tracking-wide ${getStatusColor(column.id)}`}>
                    {column.label}
                  </span>
                  <Badge variant="secondary" className="ml-auto no-default-hover-elevate no-default-active-elevate">
                    {items.length}
                  </Badge>
                </div>

                <Droppable droppableId={column.id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex-1 rounded-md p-2 space-y-2 min-h-[200px] transition-colors duration-200 ${
                        snapshot.isDraggingOver
                          ? "bg-accent/50 ring-2 ring-primary/20"
                          : "bg-muted/30"
                      }`}
                      data-testid={`droppable-${column.id}`}
                    >
                      {items.map((deal, index) => (
                        <Draggable key={deal.id} draggableId={deal.id} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              style={provided.draggableProps.style}
                              className={`transition-shadow duration-200 ${
                                snapshot.isDragging ? "z-50" : ""
                              }`}
                            >
                              <Card
                                className={`${snapshot.isDragging ? "shadow-lg ring-2 ring-primary/30" : ""}`}
                                data-testid={`card-deal-${deal.id}`}
                              >
                                <CardHeader className="flex flex-row items-start gap-2 pb-2 p-3">
                                  <div
                                    {...provided.dragHandleProps}
                                    className="mt-0.5 cursor-grab active:cursor-grabbing text-muted-foreground/50 hover:text-muted-foreground"
                                    data-testid={`drag-handle-${deal.id}`}
                                  >
                                    <GripVertical className="h-4 w-4" />
                                  </div>
                                  <div className="space-y-1 min-w-0 flex-1">
                                    <CardTitle className="text-sm">
                                      <Link href={`/deals/${deal.id}`} data-testid={`link-deal-${deal.id}`}>
                                        <span className="hover:underline cursor-pointer">{deal.title}</span>
                                      </Link>
                                    </CardTitle>
                                    <p className="text-xs text-muted-foreground" data-testid={`text-deal-client-${deal.id}`}>
                                      {clientMap.get(deal.clientId) ?? "Unknown"}
                                    </p>
                                  </div>
                                </CardHeader>
                                <CardContent className="space-y-1.5 text-xs p-3 pt-0">
                                  <div className="flex items-center gap-1 text-muted-foreground">
                                    <DollarSign className="h-3 w-3 shrink-0" />
                                    <span data-testid={`text-deal-value-${deal.id}`}>
                                      {formatCurrency(deal.totalValue)}
                                    </span>
                                  </div>
                                  {deal.startDate && (
                                    <div className="flex items-center gap-1 text-muted-foreground">
                                      <Calendar className="h-3 w-3 shrink-0" />
                                      <span data-testid={`text-deal-date-${deal.id}`}>{formatDate(deal.startDate)}</span>
                                    </div>
                                  )}
                                  {deal.managedBy && (
                                    <div className="flex items-center gap-1 text-muted-foreground">
                                      <User className="h-3 w-3 shrink-0" />
                                      <span data-testid={`text-deal-manager-${deal.id}`}>{deal.managedBy}</span>
                                    </div>
                                  )}
                                </CardContent>
                                <CardFooter className="gap-1 flex-wrap p-3 pt-0">
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={() => navigate(`/deals/${deal.id}`)}
                                    data-testid={`button-view-deal-${deal.id}`}
                                  >
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={() => openEditDialog(deal)}
                                    data-testid={`button-edit-deal-${deal.id}`}
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                </CardFooter>
                              </Card>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            );
          })}
        </div>
      </DragDropContext>

      <Dialog open={dialogOpen} onOpenChange={(open) => { if (!open) closeDialog(); }}>
        <DialogContent data-testid="dialog-deal-form">
          <DialogHeader>
            <DialogTitle data-testid="text-dialog-title">
              {editingDeal ? "Edit Deal" : "Create New Deal"}
            </DialogTitle>
            <DialogDescription>
              {editingDeal
                ? "Update the deal details below."
                : "Fill in the details to create a new deal."}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-deal-title" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="clientId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Client</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-deal-client">
                          <SelectValue placeholder="Select a client" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {clients?.map((client) => (
                          <SelectItem key={client.id} value={client.id} data-testid={`option-client-${client.id}`}>
                            {client.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea {...field} value={field.value ?? ""} data-testid="input-deal-description" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-deal-status">
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="new">New</SelectItem>
                          <SelectItem value="negotiation">Negotiation</SelectItem>
                          <SelectItem value="internal_review">Internal Review</SelectItem>
                          <SelectItem value="pending_approval">Pending Approval</SelectItem>
                          <SelectItem value="approved">Approved</SelectItem>
                          <SelectItem value="rejected">Rejected</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="startDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Start Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} value={field.value ?? ""} data-testid="input-deal-start-date" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="duration"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Duration</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., 3 months" {...field} value={field.value ?? ""} data-testid="input-deal-duration" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="managedBy"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Managed By</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value ?? ""} data-testid="input-deal-managed-by" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeDialog}
                  data-testid="button-cancel-deal"
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending} data-testid="button-submit-deal">
                  {isPending
                    ? editingDeal
                      ? "Updating..."
                      : "Creating..."
                    : editingDeal
                      ? "Update Deal"
                      : "Create Deal"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
