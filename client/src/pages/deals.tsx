import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useLocation } from "wouter";
import { Plus, Pencil, Eye, Handshake, Calendar, DollarSign, User } from "lucide-react";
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
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "new", label: "New" },
  { value: "negotiation", label: "Negotiation" },
  { value: "internal_review", label: "Internal Review" },
  { value: "pending_approval", label: "Pending Approval" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

function formatCurrency(value: number | null | undefined): string {
  if (value == null) return "$0.00";
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getStatusBadge(status: string) {
  switch (status) {
    case "new":
      return <Badge variant="secondary" data-testid="badge-status">New</Badge>;
    case "negotiation":
      return <Badge variant="default" data-testid="badge-status">Negotiation</Badge>;
    case "internal_review":
      return <Badge variant="outline" data-testid="badge-status">Internal Review</Badge>;
    case "pending_approval":
      return <Badge variant="outline" data-testid="badge-status">Pending Approval</Badge>;
    case "approved":
      return <Badge variant="default" className="bg-emerald-600 text-white no-default-hover-elevate" data-testid="badge-status">Approved</Badge>;
    case "rejected":
      return <Badge variant="destructive" data-testid="badge-status">Rejected</Badge>;
    default:
      return <Badge variant="secondary" data-testid="badge-status">{status}</Badge>;
  }
}

export default function Deals() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [statusFilter, setStatusFilter] = useState("all");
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

  const filteredDeals = useMemo(() => {
    if (!deals) return [];
    if (statusFilter === "all") return deals;
    return deals.filter((d) => d.status === statusFilter);
  }, [deals, statusFilter]);

  const clientMap = useMemo(() => {
    const map = new Map<string, string>();
    clients?.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [clients]);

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

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Deals</h1>
          <p className="text-muted-foreground" data-testid="text-page-subtitle">
            Manage agreements and proposals
          </p>
        </div>
        <Button onClick={openAddDialog} data-testid="button-create-deal">
          <Plus className="mr-2 h-4 w-4" />
          Create New Deal
        </Button>
      </div>

      <Tabs value={statusFilter} onValueChange={setStatusFilter}>
        <TabsList className="flex-wrap" data-testid="tabs-status-filter">
          {STATUS_TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} data-testid={`tab-${tab.value}`}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value={statusFilter} className="mt-4">
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="loading-skeleton">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-48 w-full" />
              ))}
            </div>
          ) : filteredDeals.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground" data-testid="empty-state">
              <Handshake className="h-12 w-12 mb-4" />
              <p className="text-lg font-medium">No deals found</p>
              <p className="text-sm">Create your first deal to get started.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDeals.map((deal) => (
                <Card key={deal.id} className="hover-elevate" data-testid={`card-deal-${deal.id}`}>
                  <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <CardTitle className="text-base">
                        <Link href={`/deals/${deal.id}`} data-testid={`link-deal-${deal.id}`}>
                          <span className="hover:underline cursor-pointer">{deal.title}</span>
                        </Link>
                      </CardTitle>
                      <p className="text-sm text-muted-foreground" data-testid={`text-deal-client-${deal.id}`}>
                        {clientMap.get(deal.clientId) ?? "Unknown Client"}
                      </p>
                    </div>
                    {getStatusBadge(deal.status)}
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <DollarSign className="h-3.5 w-3.5 shrink-0" />
                      <span data-testid={`text-deal-value-${deal.id}`}>
                        {formatCurrency(deal.totalValue)}
                      </span>
                    </div>
                    {deal.startDate && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        <span data-testid={`text-deal-date-${deal.id}`}>{formatDate(deal.startDate)}</span>
                      </div>
                    )}
                    {deal.managedBy && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <User className="h-3.5 w-3.5 shrink-0" />
                        <span data-testid={`text-deal-manager-${deal.id}`}>{deal.managedBy}</span>
                      </div>
                    )}
                  </CardContent>
                  <CardFooter className="gap-1 flex-wrap">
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
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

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
