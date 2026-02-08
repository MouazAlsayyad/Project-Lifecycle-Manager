import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Search, Plus, Pencil, Eye, Trash2, Check, Package, Clock, DollarSign } from "lucide-react";
import type { Item, Supplier, ItemSupplierPrice, PriceHistory } from "@shared/schema";
import { insertItemSchema } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { formatDate } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Form, FormField, FormItem, FormLabel, FormControl, FormMessage,
} from "@/components/ui/form";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

type InsertItem = {
  code: string;
  name: string;
  category: string;
  unit: string;
  description?: string | null;
  basePrice: number;
  currency?: string | null;
  taxCategory?: string | null;
  isActive?: boolean | null;
};

function formatPrice(price: number, currency?: string | null) {
  return `${currency || "$"}${price.toFixed(2)}`;
}

function getCategoryVariant(category: string): "default" | "secondary" | "outline" {
  switch (category) {
    case "material": return "default";
    case "service": return "secondary";
    case "equipment": return "outline";
    default: return "secondary";
  }
}

export default function PriceList() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [viewingItem, setViewingItem] = useState<Item | null>(null);
  const [addingSupplierPrice, setAddingSupplierPrice] = useState(false);

  const { data: items, isLoading } = useQuery<Item[]>({
    queryKey: ["/api/items"],
  });

  const form = useForm<InsertItem>({
    resolver: zodResolver(insertItemSchema),
    defaultValues: {
      code: "",
      name: "",
      category: "material",
      unit: "each",
      description: "",
      basePrice: 0,
      currency: "USD",
      taxCategory: "taxable",
      isActive: true,
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: InsertItem) => apiRequest("POST", "/api/items", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/items"] });
      toast({ title: "Item created successfully" });
      closeDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Failed to create item", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: InsertItem) =>
      apiRequest("PATCH", `/api/items/${editingItem!.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/items"] });
      toast({ title: "Item updated successfully" });
      closeDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update item", description: error.message, variant: "destructive" });
    },
  });

  const filteredItems = useMemo(() => {
    if (!items) return [];
    let filtered = items;
    if (categoryFilter !== "all") {
      filtered = filtered.filter((item) => item.category === categoryFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q)
      );
    }
    return filtered;
  }, [items, searchQuery, categoryFilter]);

  function closeDialog() {
    setDialogOpen(false);
    setEditingItem(null);
    form.reset({
      code: "",
      name: "",
      category: "material",
      unit: "each",
      description: "",
      basePrice: 0,
      currency: "USD",
      taxCategory: "taxable",
      isActive: true,
    });
  }

  function openAddDialog() {
    setEditingItem(null);
    form.reset({
      code: "",
      name: "",
      category: "material",
      unit: "each",
      description: "",
      basePrice: 0,
      currency: "USD",
      taxCategory: "taxable",
      isActive: true,
    });
    setDialogOpen(true);
  }

  function openEditDialog(item: Item) {
    setEditingItem(item);
    form.reset({
      code: item.code,
      name: item.name,
      category: item.category,
      unit: item.unit,
      description: item.description ?? "",
      basePrice: item.basePrice,
      currency: item.currency ?? "USD",
      taxCategory: item.taxCategory ?? "taxable",
      isActive: item.isActive ?? true,
    });
    setDialogOpen(true);
  }

  function onSubmit(data: InsertItem) {
    if (editingItem) {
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
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Master Price List</h1>
          <p className="text-muted-foreground" data-testid="text-page-subtitle">
            Manage items, services, and supplier pricing
          </p>
        </div>
        <Button onClick={openAddDialog} data-testid="button-add-item">
          <Plus className="mr-2 h-4 w-4" />
          Add Item
        </Button>
      </div>

      <div className="flex flex-row gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-items"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-[180px]" data-testid="select-category-filter">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="material">Material</SelectItem>
            <SelectItem value="service">Service</SelectItem>
            <SelectItem value="equipment">Equipment</SelectItem>
            <SelectItem value="other">Other</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-3" data-testid="loading-skeleton">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground" data-testid="empty-state">
          <Package className="h-12 w-12 mb-4" />
          <p className="text-lg font-medium">No items found</p>
          <p className="text-sm">Add your first item to get started.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead>Base Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[100px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredItems.map((item) => (
                <TableRow key={item.id} data-testid={`row-item-${item.id}`}>
                  <TableCell className="font-medium" data-testid={`text-item-code-${item.id}`}>
                    {item.code}
                  </TableCell>
                  <TableCell data-testid={`text-item-name-${item.id}`}>
                    {item.name}
                  </TableCell>
                  <TableCell data-testid={`badge-item-category-${item.id}`}>
                    <Badge variant={getCategoryVariant(item.category)} className="no-default-hover-elevate">
                      {item.category}
                    </Badge>
                  </TableCell>
                  <TableCell data-testid={`text-item-unit-${item.id}`}>
                    {item.unit}
                  </TableCell>
                  <TableCell data-testid={`text-item-price-${item.id}`}>
                    {formatPrice(item.basePrice, item.currency)}
                  </TableCell>
                  <TableCell data-testid={`badge-item-status-${item.id}`}>
                    <Badge
                      variant={item.isActive ? "default" : "secondary"}
                      className={`no-default-hover-elevate ${item.isActive ? "bg-green-600 text-white" : ""}`}
                    >
                      {item.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setViewingItem(item)}
                        data-testid={`button-view-item-${item.id}`}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openEditDialog(item)}
                        data-testid={`button-edit-item-${item.id}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(open) => { if (!open) closeDialog(); }}>
        <DialogContent className="max-w-lg" data-testid="dialog-item-form">
          <DialogHeader>
            <DialogTitle data-testid="text-dialog-title">
              {editingItem ? "Edit Item" : "Add Item"}
            </DialogTitle>
            <DialogDescription>
              {editingItem
                ? "Update the item details below."
                : "Fill in the details to add a new item."}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pr-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="code"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Code</FormLabel>
                        <FormControl>
                          <Input placeholder="MAT-001" {...field} data-testid="input-item-code" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Name</FormLabel>
                        <FormControl>
                          <Input {...field} data-testid="input-item-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="category"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Category</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-item-category">
                              <SelectValue placeholder="Select category" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="material">Material</SelectItem>
                            <SelectItem value="service">Service</SelectItem>
                            <SelectItem value="equipment">Equipment</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="unit"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Unit</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-item-unit">
                              <SelectValue placeholder="Select unit" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="each">Each</SelectItem>
                            <SelectItem value="kg">Kg</SelectItem>
                            <SelectItem value="m²">m²</SelectItem>
                            <SelectItem value="hours">Hours</SelectItem>
                            <SelectItem value="ton">Ton</SelectItem>
                            <SelectItem value="license">License</SelectItem>
                            <SelectItem value="m³">m³</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="basePrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Base Price</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            {...field}
                            onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                            data-testid="input-item-base-price"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="currency"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Currency</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value ?? "USD"} data-testid="input-item-currency" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="taxCategory"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tax Category</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value ?? "taxable"}>
                        <FormControl>
                          <SelectTrigger data-testid="select-item-tax-category">
                            <SelectValue placeholder="Select tax category" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="taxable">Taxable</SelectItem>
                          <SelectItem value="exempt">Exempt</SelectItem>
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
                        <Textarea {...field} value={field.value ?? ""} data-testid="input-item-description" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between gap-2">
                      <FormLabel>Active</FormLabel>
                      <FormControl>
                        <Switch
                          checked={field.value ?? true}
                          onCheckedChange={field.onChange}
                          data-testid="switch-item-active"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={closeDialog} data-testid="button-cancel-item">
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isPending} data-testid="button-submit-item">
                    {isPending
                      ? editingItem ? "Updating..." : "Creating..."
                      : editingItem ? "Update Item" : "Add Item"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {viewingItem && (
        <ItemDetailDialog
          item={viewingItem}
          open={!!viewingItem}
          onClose={() => { setViewingItem(null); setAddingSupplierPrice(false); }}
          addingSupplierPrice={addingSupplierPrice}
          setAddingSupplierPrice={setAddingSupplierPrice}
        />
      )}
    </div>
  );
}

function ItemDetailDialog({
  item,
  open,
  onClose,
  addingSupplierPrice,
  setAddingSupplierPrice,
}: {
  item: Item;
  open: boolean;
  onClose: () => void;
  addingSupplierPrice: boolean;
  setAddingSupplierPrice: (v: boolean) => void;
}) {
  const { toast } = useToast();

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-3xl max-h-[85vh]" data-testid="dialog-item-detail">
        <DialogHeader>
          <DialogTitle data-testid="text-detail-title">{item.name}</DialogTitle>
          <DialogDescription>
            {item.code} &middot; {item.category} &middot; {formatPrice(item.basePrice, item.currency)}
          </DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="supplier-pricing" className="w-full">
          <TabsList className="w-full" data-testid="tabs-item-detail">
            <TabsTrigger value="supplier-pricing" data-testid="tab-supplier-pricing">Supplier Pricing</TabsTrigger>
            <TabsTrigger value="price-history" data-testid="tab-price-history">Price History</TabsTrigger>
            <TabsTrigger value="update-price" data-testid="tab-update-price">Update Price</TabsTrigger>
          </TabsList>
          <TabsContent value="supplier-pricing">
            <SupplierPricingTab
              item={item}
              adding={addingSupplierPrice}
              setAdding={setAddingSupplierPrice}
            />
          </TabsContent>
          <TabsContent value="price-history">
            <PriceHistoryTab item={item} />
          </TabsContent>
          <TabsContent value="update-price">
            <UpdatePriceTab item={item} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function SupplierPricingTab({
  item,
  adding,
  setAdding,
}: {
  item: Item;
  adding: boolean;
  setAdding: (v: boolean) => void;
}) {
  const { toast } = useToast();
  const [newSupplierId, setNewSupplierId] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newLeadTime, setNewLeadTime] = useState("");
  const [newMinOrder, setNewMinOrder] = useState("");
  const [newIsPreferred, setNewIsPreferred] = useState(false);

  const { data: supplierPrices, isLoading: pricesLoading } = useQuery<ItemSupplierPrice[]>({
    queryKey: ["/api/items", item.id, "supplier-prices"],
  });

  const { data: suppliers } = useQuery<Supplier[]>({
    queryKey: ["/api/suppliers"],
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/item-supplier-prices", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/items", item.id, "supplier-prices"] });
      toast({ title: "Supplier price added" });
      resetForm();
    },
    onError: (error: Error) => {
      toast({ title: "Failed to add supplier price", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/item-supplier-prices/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/items", item.id, "supplier-prices"] });
      toast({ title: "Supplier price removed" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to remove supplier price", description: error.message, variant: "destructive" });
    },
  });

  function resetForm() {
    setAdding(false);
    setNewSupplierId("");
    setNewPrice("");
    setNewLeadTime("");
    setNewMinOrder("");
    setNewIsPreferred(false);
  }

  function handleAddSubmit() {
    if (!newSupplierId || !newPrice) return;
    createMutation.mutate({
      itemId: item.id,
      supplierId: newSupplierId,
      price: parseFloat(newPrice),
      leadTimeDays: newLeadTime ? parseInt(newLeadTime) : null,
      minOrderQty: newMinOrder ? parseInt(newMinOrder) : null,
      isPreferred: newIsPreferred,
    });
  }

  function getSupplierName(supplierId: string) {
    return suppliers?.find((s) => s.id === supplierId)?.name ?? supplierId;
  }

  return (
    <div className="space-y-4 mt-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-sm text-muted-foreground">Supplier-specific pricing for this item</p>
        <Button
          size="sm"
          onClick={() => setAdding(true)}
          disabled={adding}
          data-testid="button-add-supplier-price"
        >
          <Plus className="mr-2 h-4 w-4" />
          Add Supplier Price
        </Button>
      </div>

      {pricesLoading ? (
        <div className="space-y-2" data-testid="loading-supplier-prices">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : (
        <>
          {adding && (
            <Card data-testid="form-add-supplier-price">
              <CardContent className="pt-4 space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-sm font-medium">Supplier</label>
                    <Select value={newSupplierId} onValueChange={setNewSupplierId}>
                      <SelectTrigger data-testid="select-supplier">
                        <SelectValue placeholder="Select supplier" />
                      </SelectTrigger>
                      <SelectContent>
                        {suppliers?.map((s) => (
                          <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm font-medium">Price</label>
                    <Input
                      type="number"
                      step="0.01"
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      placeholder="0.00"
                      data-testid="input-supplier-price"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Lead Time (days)</label>
                    <Input
                      type="number"
                      value={newLeadTime}
                      onChange={(e) => setNewLeadTime(e.target.value)}
                      placeholder="0"
                      data-testid="input-supplier-lead-time"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Min Order Qty</label>
                    <Input
                      type="number"
                      value={newMinOrder}
                      onChange={(e) => setNewMinOrder(e.target.value)}
                      placeholder="0"
                      data-testid="input-supplier-min-order"
                    />
                  </div>
                  <div className="flex items-end gap-2">
                    <div className="flex items-center gap-2">
                      <label className="text-sm font-medium">Preferred</label>
                      <Switch
                        checked={newIsPreferred}
                        onCheckedChange={setNewIsPreferred}
                        data-testid="switch-supplier-preferred"
                      />
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={handleAddSubmit}
                    disabled={createMutation.isPending}
                    data-testid="button-save-supplier-price"
                  >
                    {createMutation.isPending ? "Saving..." : "Save"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={resetForm}
                    data-testid="button-cancel-supplier-price"
                  >
                    Cancel
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {(!supplierPrices || supplierPrices.length === 0) && !adding ? (
            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground" data-testid="empty-supplier-prices">
              <DollarSign className="h-8 w-8 mb-2" />
              <p className="text-sm">No supplier prices configured</p>
            </div>
          ) : (
            supplierPrices && supplierPrices.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Supplier</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Lead Time</TableHead>
                    <TableHead>Min Order</TableHead>
                    <TableHead>Preferred</TableHead>
                    <TableHead className="w-[60px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {supplierPrices.map((sp) => (
                    <TableRow key={sp.id} data-testid={`row-supplier-price-${sp.id}`}>
                      <TableCell data-testid={`text-supplier-name-${sp.id}`}>
                        {getSupplierName(sp.supplierId)}
                      </TableCell>
                      <TableCell data-testid={`text-supplier-price-${sp.id}`}>
                        {formatPrice(sp.price, item.currency)}
                      </TableCell>
                      <TableCell data-testid={`text-supplier-lead-time-${sp.id}`}>
                        {sp.leadTimeDays != null ? `${sp.leadTimeDays} days` : "-"}
                      </TableCell>
                      <TableCell data-testid={`text-supplier-min-order-${sp.id}`}>
                        {sp.minOrderQty != null ? sp.minOrderQty : "-"}
                      </TableCell>
                      <TableCell data-testid={`text-supplier-preferred-${sp.id}`}>
                        {sp.isPreferred ? <Check className="h-4 w-4 text-green-600" /> : "-"}
                      </TableCell>
                      <TableCell>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => deleteMutation.mutate(sp.id)}
                          disabled={deleteMutation.isPending}
                          data-testid={`button-delete-supplier-price-${sp.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )
          )}
        </>
      )}
    </div>
  );
}

function PriceHistoryTab({ item }: { item: Item }) {
  const { data: history, isLoading } = useQuery<PriceHistory[]>({
    queryKey: ["/api/items", item.id, "price-history"],
  });

  if (isLoading) {
    return (
      <div className="space-y-3 mt-4" data-testid="loading-price-history">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  if (!history || history.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground mt-4" data-testid="empty-price-history">
        <Clock className="h-8 w-8 mb-2" />
        <p className="text-sm">No price history available</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 mt-4" data-testid="price-history-list">
      {history.map((entry) => (
        <Card key={entry.id} data-testid={`card-price-history-${entry.id}`}>
          <CardContent className="py-3 px-4">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="space-y-1">
                <p className="font-medium" data-testid={`text-history-price-${entry.id}`}>
                  {formatPrice(entry.price, item.currency)}
                </p>
                {entry.reason && (
                  <p className="text-sm text-muted-foreground" data-testid={`text-history-reason-${entry.id}`}>
                    {entry.reason}
                  </p>
                )}
              </div>
              <div className="text-right space-y-1">
                <p className="text-sm" data-testid={`text-history-date-${entry.id}`}>
                  {formatDate(entry.effectiveDate)}
                </p>
                {entry.changedBy && (
                  <p className="text-xs text-muted-foreground" data-testid={`text-history-changed-by-${entry.id}`}>
                    by {entry.changedBy}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function UpdatePriceTab({ item }: { item: Item }) {
  const { toast } = useToast();
  const [newPrice, setNewPrice] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().split("T")[0]);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleUpdatePrice() {
    if (!newPrice || !effectiveDate) {
      toast({ title: "Please fill in the required fields", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    try {
      await apiRequest("PATCH", `/api/items/${item.id}`, {
        basePrice: parseFloat(newPrice),
      });

      await apiRequest("POST", "/api/price-history", {
        itemId: item.id,
        price: parseFloat(newPrice),
        effectiveDate,
        reason: reason || null,
        changedBy: "Admin",
      });

      queryClient.invalidateQueries({ queryKey: ["/api/items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/items", item.id, "price-history"] });

      toast({ title: "Price updated successfully" });
      setNewPrice("");
      setReason("");
    } catch (error: any) {
      toast({ title: "Failed to update price", description: error.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="mt-4">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-base">Update Base Price</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Current base price: {formatPrice(item.basePrice, item.currency)}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">New Price</label>
            <Input
              type="number"
              step="0.01"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              placeholder="0.00"
              data-testid="input-update-price"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Effective Date</label>
            <Input
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              data-testid="input-update-effective-date"
            />
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Reason for Change</label>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe the reason for the price change..."
            data-testid="input-update-reason"
          />
        </div>
        <Button
          onClick={handleUpdatePrice}
          disabled={isSubmitting}
          data-testid="button-update-price"
        >
          {isSubmitting ? "Updating..." : "Update Price"}
        </Button>
      </CardContent>
    </Card>
  );
}
