import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useLocation, useParams } from "wouter";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Search,
  CheckCircle,
  AlertTriangle,
  FileText,
  Milestone as MilestoneIcon,
  Package,
  ExternalLink,
} from "lucide-react";
import type { Deal, DealItem, DealMilestone, Item, ItemSupplierPrice, Client, Project } from "@shared/schema";
import { insertDealMilestoneSchema } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { formatDate } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from "@/components/ui/table";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { z } from "zod";

function formatCurrency(value: number | null | undefined): string {
  if (value == null) return "$0.00";
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getStatusBadge(status: string) {
  switch (status) {
    case "new":
      return <Badge variant="secondary">New</Badge>;
    case "negotiation":
      return <Badge variant="default">Negotiation</Badge>;
    case "internal_review":
      return <Badge variant="outline">Internal Review</Badge>;
    case "pending_approval":
      return <Badge variant="outline">Pending Approval</Badge>;
    case "approved":
      return <Badge variant="default" className="bg-emerald-600 text-white no-default-hover-elevate">Approved</Badge>;
    case "rejected":
      return <Badge variant="destructive">Rejected</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

const STATUS_FLOW = ["new", "negotiation", "internal_review", "pending_approval"];
const STATUS_LABELS: Record<string, string> = {
  new: "New",
  negotiation: "Negotiation",
  internal_review: "Internal Review",
  pending_approval: "Pending Approval",
  approved: "Approved",
  rejected: "Rejected",
};

export default function DealDetail() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const params = useParams<{ id: string }>();
  const dealId = params.id;

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [milestoneDialogOpen, setMilestoneDialogOpen] = useState(false);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);

  const [itemSearch, setItemSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  const [selectedPrice, setSelectedPrice] = useState<number>(0);
  const [selectedSupplierName, setSelectedSupplierName] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(1);

  const { data: deal, isLoading: dealLoading } = useQuery<Deal>({
    queryKey: ["/api/deals", dealId],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: dealItems, isLoading: itemsLoading } = useQuery<DealItem[]>({
    queryKey: ["/api/deals", dealId, "items"],
  });

  const { data: dealMilestones, isLoading: milestonesLoading } = useQuery<DealMilestone[]>({
    queryKey: ["/api/deals", dealId, "milestones"],
  });

  const { data: allItems } = useQuery<Item[]>({
    queryKey: ["/api/items"],
  });

  const { data: supplierPrices } = useQuery<ItemSupplierPrice[]>({
    queryKey: ["/api/items", selectedItemId, "supplier-prices"],
    enabled: !!selectedItemId,
  });

  const { data: projects } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
    enabled: deal?.status === "approved",
  });

  const clientName = useMemo(() => {
    if (!deal || !clients) return "";
    return clients.find((c) => c.id === deal.clientId)?.name ?? "Unknown Client";
  }, [deal, clients]);

  const categories = useMemo(() => {
    if (!allItems) return [];
    const cats = new Set(allItems.map((i) => i.category));
    return Array.from(cats).sort();
  }, [allItems]);

  const filteredItems = useMemo(() => {
    if (!allItems) return [];
    let result = allItems;
    if (categoryFilter !== "all") {
      result = result.filter((i) => i.category === categoryFilter);
    }
    if (itemSearch.trim()) {
      const q = itemSearch.toLowerCase();
      result = result.filter(
        (i) => i.name.toLowerCase().includes(q) || i.code.toLowerCase().includes(q)
      );
    }
    return result;
  }, [allItems, categoryFilter, itemSearch]);

  const selectedItem = useMemo(() => {
    if (!selectedItemId || !allItems) return null;
    return allItems.find((i) => i.id === selectedItemId) ?? null;
  }, [selectedItemId, allItems]);

  const subtotal = quantity * selectedPrice;

  const itemsSubtotal = useMemo(() => {
    if (!dealItems) return 0;
    return dealItems.reduce((sum, di) => sum + di.subtotal, 0);
  }, [dealItems]);

  const tax = itemsSubtotal * 0.05;
  const total = itemsSubtotal + tax;

  const linkedProject = useMemo(() => {
    if (!projects || !dealId) return null;
    return projects.find((p) => p.dealId === dealId) ?? null;
  }, [projects, dealId]);

  const addItemMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/deal-items", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals", dealId, "items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
      toast({ title: "Item added to deal" });
      resetItemSelection();
      setItemModalOpen(false);
    },
    onError: (error: Error) => {
      toast({ title: "Failed to add item", description: error.message, variant: "destructive" });
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/deal-items/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals", dealId, "items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
      toast({ title: "Item removed from deal" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to remove item", description: error.message, variant: "destructive" });
    },
  });

  const milestoneForm = useForm({
    resolver: zodResolver(
      insertDealMilestoneSchema.extend({
        name: z.string().min(1, "Name is required"),
      })
    ),
    defaultValues: {
      dealId: dealId,
      name: "",
      description: "",
      percentage: 0,
      expectedDate: "",
    },
  });

  const addMilestoneMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/deal-milestones", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals", dealId, "milestones"] });
      toast({ title: "Milestone added" });
      closeMilestoneDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Failed to add milestone", description: error.message, variant: "destructive" });
    },
  });

  const deleteMilestoneMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/deal-milestones/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals", dealId, "milestones"] });
      toast({ title: "Milestone removed" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to remove milestone", description: error.message, variant: "destructive" });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: (newStatus: string) =>
      apiRequest("PATCH", `/api/deals/${dealId}`, { status: newStatus }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals", dealId] });
      queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
      toast({ title: "Deal status updated" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update status", description: error.message, variant: "destructive" });
    },
  });

  const approveMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/deals/${dealId}/approve`, {}),
    onSuccess: async (res) => {
      const project = await res.json();
      queryClient.invalidateQueries({ queryKey: ["/api/deals", dealId] });
      queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Deal approved and converted to project" });
      setApproveDialogOpen(false);
      navigate(`/projects/${project.id}`);
    },
    onError: (error: Error) => {
      toast({ title: "Failed to approve deal", description: error.message, variant: "destructive" });
    },
  });

  function resetItemSelection() {
    setSelectedItemId(null);
    setSelectedSupplierId(null);
    setSelectedPrice(0);
    setSelectedSupplierName("");
    setQuantity(1);
    setItemSearch("");
    setCategoryFilter("all");
  }

  function handleSelectItem(item: Item) {
    setSelectedItemId(item.id);
    setSelectedSupplierId(null);
    setSelectedPrice(item.basePrice);
    setSelectedSupplierName("Internal");
    setQuantity(1);
  }

  function handleSelectSupplier(sp: ItemSupplierPrice, supplierName: string) {
    setSelectedSupplierId(sp.supplierId);
    setSelectedPrice(sp.price);
    setSelectedSupplierName(supplierName);
  }

  function handleAddItemToDeal() {
    if (!selectedItem) return;
    addItemMutation.mutate({
      dealId,
      itemId: selectedItem.id,
      supplierId: selectedSupplierId,
      itemName: selectedItem.name,
      supplierName: selectedSupplierName,
      quantity,
      unitPrice: selectedPrice,
      unit: selectedItem.unit,
      subtotal: quantity * selectedPrice,
    });
  }

  function closeMilestoneDialog() {
    setMilestoneDialogOpen(false);
    milestoneForm.reset({
      dealId,
      name: "",
      description: "",
      percentage: 0,
      expectedDate: "",
    });
  }

  function onMilestoneSubmit(data: any) {
    addMilestoneMutation.mutate({
      ...data,
      dealId,
      percentage: data.percentage ? Number(data.percentage) : null,
    });
  }

  if (dealLoading) {
    return (
      <div className="p-6 space-y-6" data-testid="loading-skeleton">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-6 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!deal) {
    return (
      <div className="p-6 space-y-4" data-testid="not-found">
        <Link href="/deals">
          <Button variant="ghost" data-testid="button-back">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Deals
          </Button>
        </Link>
        <p className="text-muted-foreground">Deal not found.</p>
      </div>
    );
  }

  const currentStatusIdx = STATUS_FLOW.indexOf(deal.status);
  const nextStatus = currentStatusIdx >= 0 && currentStatusIdx < STATUS_FLOW.length - 1
    ? STATUS_FLOW[currentStatusIdx + 1]
    : null;

  return (
    <div className="p-6 space-y-6">
      <div className="space-y-2">
        <Link href="/deals">
          <Button variant="ghost" data-testid="button-back">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Deals
          </Button>
        </Link>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl font-bold" data-testid="text-deal-title">{deal.title}</h1>
          {getStatusBadge(deal.status)}
        </div>
        <p className="text-muted-foreground" data-testid="text-deal-subtitle">
          {clientName}
          {deal.managedBy && ` \u00B7 Managed by ${deal.managedBy}`}
        </p>
      </div>

      <Tabs defaultValue="overview">
        <TabsList data-testid="tabs-deal-detail">
          <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
          <TabsTrigger value="items" data-testid="tab-items">Items & Resources</TabsTrigger>
          <TabsTrigger value="milestones" data-testid="tab-milestones">Milestones</TabsTrigger>
          {deal.status !== "approved" && (
            <TabsTrigger value="approval" data-testid="tab-approval">Approval</TabsTrigger>
          )}
          {deal.status === "approved" && (
            <TabsTrigger value="approval" data-testid="tab-approval">Status</TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Deal Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {deal.description && (
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-1">Description</p>
                  <p className="text-sm" data-testid="text-deal-description">{deal.description}</p>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-1">Start Date</p>
                  <p className="text-sm" data-testid="text-deal-start-date">{formatDate(deal.startDate)}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-1">Duration</p>
                  <p className="text-sm" data-testid="text-deal-duration">{deal.duration ?? "Not set"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-1">Total Value</p>
                  <p className="text-sm font-semibold" data-testid="text-deal-total-value">
                    {formatCurrency(deal.totalValue)}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-1">Status</p>
                  {getStatusBadge(deal.status)}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="items" className="mt-4 space-y-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <h2 className="text-lg font-semibold" data-testid="text-items-heading">Deal Items</h2>
            <Button onClick={() => { resetItemSelection(); setItemModalOpen(true); }} data-testid="button-add-item">
              <Plus className="mr-2 h-4 w-4" />
              Add Item
            </Button>
          </div>

          {itemsLoading ? (
            <div className="space-y-3" data-testid="loading-items">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !dealItems || dealItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground" data-testid="empty-state-items">
              <Package className="h-12 w-12 mb-4" />
              <p className="text-lg font-medium">No items added yet</p>
              <p className="text-sm">Add items from the master price list.</p>
            </div>
          ) : (
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>Supplier</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead>Unit</TableHead>
                      <TableHead className="text-right">Unit Price</TableHead>
                      <TableHead className="text-right">Subtotal</TableHead>
                      <TableHead className="w-[60px]">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dealItems.map((di) => (
                      <TableRow key={di.id} data-testid={`row-deal-item-${di.id}`}>
                        <TableCell className="font-medium" data-testid={`text-item-name-${di.id}`}>
                          {di.itemName}
                        </TableCell>
                        <TableCell data-testid={`text-item-supplier-${di.id}`}>
                          {di.supplierName ?? "Internal"}
                        </TableCell>
                        <TableCell className="text-right" data-testid={`text-item-qty-${di.id}`}>
                          {di.quantity}
                        </TableCell>
                        <TableCell data-testid={`text-item-unit-${di.id}`}>{di.unit}</TableCell>
                        <TableCell className="text-right" data-testid={`text-item-price-${di.id}`}>
                          {formatCurrency(di.unitPrice)}
                        </TableCell>
                        <TableCell className="text-right font-medium" data-testid={`text-item-subtotal-${di.id}`}>
                          {formatCurrency(di.subtotal)}
                        </TableCell>
                        <TableCell>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => deleteItemMutation.mutate(di.id)}
                            disabled={deleteItemMutation.isPending}
                            data-testid={`button-delete-item-${di.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell colSpan={5} className="text-right font-medium">Subtotal</TableCell>
                      <TableCell className="text-right font-medium" data-testid="text-items-subtotal">
                        {formatCurrency(itemsSubtotal)}
                      </TableCell>
                      <TableCell />
                    </TableRow>
                    <TableRow>
                      <TableCell colSpan={5} className="text-right font-medium">Tax (5%)</TableCell>
                      <TableCell className="text-right font-medium" data-testid="text-items-tax">
                        {formatCurrency(tax)}
                      </TableCell>
                      <TableCell />
                    </TableRow>
                    <TableRow>
                      <TableCell colSpan={5} className="text-right font-bold">Total</TableCell>
                      <TableCell className="text-right font-bold" data-testid="text-items-total">
                        {formatCurrency(total)}
                      </TableCell>
                      <TableCell />
                    </TableRow>
                  </TableFooter>
                </Table>
              </CardContent>
            </Card>
          )}
          <p className="text-xs text-muted-foreground" data-testid="text-price-note">
            Current market prices shown. Prices will be locked upon approval.
          </p>
        </TabsContent>

        <TabsContent value="milestones" className="mt-4 space-y-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <h2 className="text-lg font-semibold" data-testid="text-milestones-heading">Milestones</h2>
            <Button
              onClick={() => {
                milestoneForm.reset({ dealId, name: "", description: "", percentage: 0, expectedDate: "" });
                setMilestoneDialogOpen(true);
              }}
              data-testid="button-add-milestone"
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Milestone
            </Button>
          </div>

          {milestonesLoading ? (
            <div className="space-y-3" data-testid="loading-milestones">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : !dealMilestones || dealMilestones.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground" data-testid="empty-state-milestones">
              <MilestoneIcon className="h-12 w-12 mb-4" />
              <p className="text-lg font-medium">No milestones yet</p>
              <p className="text-sm">Add milestones to track progress.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {dealMilestones.map((ms) => (
                <Card key={ms.id} data-testid={`card-milestone-${ms.id}`}>
                  <CardHeader className="flex flex-row items-start justify-between gap-2 py-4">
                    <div className="space-y-1">
                      <CardTitle className="text-base" data-testid={`text-milestone-name-${ms.id}`}>
                        {ms.name}
                      </CardTitle>
                      {ms.description && (
                        <CardDescription data-testid={`text-milestone-desc-${ms.id}`}>
                          {ms.description}
                        </CardDescription>
                      )}
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteMilestoneMutation.mutate(ms.id)}
                      disabled={deleteMilestoneMutation.isPending}
                      data-testid={`button-delete-milestone-${ms.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                      {ms.percentage != null && (
                        <span data-testid={`text-milestone-pct-${ms.id}`}>
                          {ms.percentage}% of total
                        </span>
                      )}
                      {ms.expectedDate && (
                        <span data-testid={`text-milestone-date-${ms.id}`}>
                          Expected: {formatDate(ms.expectedDate)}
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="approval" className="mt-4 space-y-4">
          {deal.status === "approved" ? (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <CheckCircle className="h-8 w-8 text-emerald-600" />
                  <div>
                    <CardTitle className="text-lg" data-testid="text-approved-title">Deal Approved</CardTitle>
                    <CardDescription data-testid="text-approved-desc">
                      This deal has been approved and converted to a project.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground mb-1">Locked Value</p>
                    <p className="text-sm font-semibold" data-testid="text-locked-value">
                      {formatCurrency(deal.totalValue)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground mb-1">Approved At</p>
                    <p className="text-sm" data-testid="text-approved-at">
                      {deal.approvedAt ? new Date(deal.approvedAt).toLocaleDateString() : "N/A"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground mb-1">Price Lock Ref</p>
                    <p className="text-sm" data-testid="text-price-lock-ref">
                      {deal.priceLockRef ?? "N/A"}
                    </p>
                  </div>
                </div>
                {linkedProject && (
                  <Link href={`/projects/${linkedProject.id}`}>
                    <Button data-testid="button-view-project">
                      <ExternalLink className="mr-2 h-4 w-4" />
                      View Project
                    </Button>
                  </Link>
                )}
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Deal Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-1">Items</p>
                      <p className="text-2xl font-bold" data-testid="text-summary-items-count">
                        {dealItems?.length ?? 0}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-1">Total Value</p>
                      <p className="text-2xl font-bold" data-testid="text-summary-total-value">
                        {formatCurrency(total)}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-muted-foreground mb-1">Milestones</p>
                      <p className="text-2xl font-bold" data-testid="text-summary-milestones-count">
                        {dealMilestones?.length ?? 0}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Status Progression</CardTitle>
                  <CardDescription>Move this deal through the approval stages.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-2 flex-wrap">
                    {STATUS_FLOW.map((s, i) => (
                      <div key={s} className="flex items-center gap-2">
                        <Badge
                          variant={deal.status === s ? "default" : "secondary"}
                          className={deal.status === s ? "" : "opacity-50"}
                          data-testid={`badge-flow-${s}`}
                        >
                          {STATUS_LABELS[s]}
                        </Badge>
                        {i < STATUS_FLOW.length - 1 && (
                          <span className="text-muted-foreground">&rarr;</span>
                        )}
                      </div>
                    ))}
                  </div>

                  <Separator />

                  <div className="flex items-center gap-3 flex-wrap">
                    {nextStatus && (
                      <Button
                        variant="outline"
                        onClick={() => updateStatusMutation.mutate(nextStatus)}
                        disabled={updateStatusMutation.isPending}
                        data-testid="button-advance-status"
                      >
                        Move to {STATUS_LABELS[nextStatus]}
                      </Button>
                    )}
                    {deal.status === "pending_approval" && (
                      <Button
                        onClick={() => setApproveDialogOpen(true)}
                        data-testid="button-approve-deal"
                      >
                        <CheckCircle className="mr-2 h-4 w-4" />
                        Approve Deal
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={itemModalOpen} onOpenChange={(open) => { if (!open) { resetItemSelection(); setItemModalOpen(false); } }}>
        <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col" data-testid="dialog-add-item">
          <DialogHeader>
            <DialogTitle data-testid="text-dialog-item-title">Add Item to Deal</DialogTitle>
            <DialogDescription>Search and select items from the master price list.</DialogDescription>
          </DialogHeader>

          {!selectedItem ? (
            <div className="flex flex-col gap-4 flex-1 min-h-0">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search items..."
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                    className="pl-9"
                    data-testid="input-search-items"
                  />
                </div>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="w-[180px]" data-testid="select-category-filter">
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <ScrollArea className="flex-1 max-h-[400px]">
                <div className="space-y-2">
                  {filteredItems.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8" data-testid="empty-items-search">
                      No items found.
                    </p>
                  ) : (
                    filteredItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-md border hover-elevate"
                        data-testid={`item-option-${item.id}`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-sm">{item.code}</span>
                            <span className="text-sm">{item.name}</span>
                          </div>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <Badge variant="secondary" className="text-xs">{item.category}</Badge>
                            <span className="text-xs text-muted-foreground">{formatCurrency(item.basePrice)}</span>
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleSelectItem(item)}
                          data-testid={`button-select-item-${item.id}`}
                        >
                          Select
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-3 rounded-md border">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium">{selectedItem.code}</span>
                  <span>{selectedItem.name}</span>
                  <Badge variant="secondary">{selectedItem.category}</Badge>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  Base price: {formatCurrency(selectedItem.basePrice)}
                </p>
              </div>

              <div>
                <p className="text-sm font-medium mb-2">Supplier Options</p>
                <RadioGroup
                  value={selectedSupplierId ?? "internal"}
                  onValueChange={(val) => {
                    if (val === "internal") {
                      setSelectedSupplierId(null);
                      setSelectedPrice(selectedItem.basePrice);
                      setSelectedSupplierName("Internal");
                    } else {
                      const sp = supplierPrices?.find((s) => s.supplierId === val);
                      if (sp) handleSelectSupplier(sp, sp.supplierId);
                    }
                  }}
                  className="space-y-2"
                  data-testid="radio-supplier-options"
                >
                  <div className="flex items-center gap-3 p-3 rounded-md border">
                    <RadioGroupItem value="internal" id="supplier-internal" data-testid="radio-supplier-internal" />
                    <Label htmlFor="supplier-internal" className="flex-1 cursor-pointer">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span>Internal (Base Price)</span>
                        <span className="font-medium">{formatCurrency(selectedItem.basePrice)}</span>
                      </div>
                    </Label>
                  </div>
                  {supplierPrices?.map((sp) => (
                    <div key={sp.id} className="flex items-center gap-3 p-3 rounded-md border">
                      <RadioGroupItem
                        value={sp.supplierId}
                        id={`supplier-${sp.id}`}
                        data-testid={`radio-supplier-${sp.supplierId}`}
                      />
                      <Label htmlFor={`supplier-${sp.id}`} className="flex-1 cursor-pointer">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span>{sp.supplierId}</span>
                            {sp.isPreferred && <Badge variant="secondary">Preferred</Badge>}
                          </div>
                          <div className="text-right">
                            <span className="font-medium">{formatCurrency(sp.price)}</span>
                            {sp.leadTimeDays != null && (
                              <p className="text-xs text-muted-foreground">{sp.leadTimeDays} days lead time</p>
                            )}
                          </div>
                        </div>
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              </div>

              <Separator />

              <div className="flex items-end gap-4 flex-wrap">
                <div className="space-y-2">
                  <Label>Quantity</Label>
                  <Input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-24"
                    data-testid="input-item-quantity"
                  />
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Subtotal</p>
                  <p className="text-lg font-semibold" data-testid="text-item-subtotal-preview">
                    {formatCurrency(subtotal)}
                  </p>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setSelectedItemId(null)} data-testid="button-back-items">
                  Back
                </Button>
                <Button
                  onClick={handleAddItemToDeal}
                  disabled={addItemMutation.isPending}
                  data-testid="button-confirm-add-item"
                >
                  {addItemMutation.isPending ? "Adding..." : "Add to Deal"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={milestoneDialogOpen} onOpenChange={(open) => { if (!open) closeMilestoneDialog(); }}>
        <DialogContent data-testid="dialog-milestone-form">
          <DialogHeader>
            <DialogTitle data-testid="text-dialog-milestone-title">Add Milestone</DialogTitle>
            <DialogDescription>Define a milestone for this deal.</DialogDescription>
          </DialogHeader>
          <Form {...milestoneForm}>
            <form onSubmit={milestoneForm.handleSubmit(onMilestoneSubmit)} className="space-y-4">
              <FormField
                control={milestoneForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-milestone-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={milestoneForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea {...field} value={field.value ?? ""} data-testid="input-milestone-description" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={milestoneForm.control}
                  name="percentage"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Percentage of Total</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          {...field}
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                          data-testid="input-milestone-percentage"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={milestoneForm.control}
                  name="expectedDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Expected Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} value={field.value ?? ""} data-testid="input-milestone-date" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={closeMilestoneDialog} data-testid="button-cancel-milestone">
                  Cancel
                </Button>
                <Button type="submit" disabled={addMilestoneMutation.isPending} data-testid="button-submit-milestone">
                  {addMilestoneMutation.isPending ? "Adding..." : "Add Milestone"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <AlertDialogContent data-testid="dialog-approve-confirmation">
          <AlertDialogHeader>
            <AlertDialogTitle data-testid="text-approve-dialog-title">Confirm Agreement Approval</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <span className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-500" />
                <span>
                  Once approved, all prices will be locked and a project will be created.
                  This action cannot be undone.
                </span>
              </span>
              <span className="block mt-3 space-y-1">
                <span className="block"><strong>Deal Value:</strong> {formatCurrency(total)}</span>
                <span className="block"><strong>Line Items:</strong> {dealItems?.length ?? 0}</span>
                <span className="block"><strong>Date:</strong> {new Date().toLocaleDateString()}</span>
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-approve">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => approveMutation.mutate()}
              disabled={approveMutation.isPending}
              data-testid="button-confirm-approve"
            >
              {approveMutation.isPending ? "Approving..." : "Yes, Approve Agreement"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
