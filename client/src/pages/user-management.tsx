import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Pencil, Trash2, Shield, ShieldCheck, ShieldAlert, Eye } from "lucide-react";
import { insertUserSchema } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import {
  Form, FormField, FormItem, FormLabel, FormControl, FormMessage,
} from "@/components/ui/form";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type UserResponse = {
  id: string;
  username: string;
  name: string | null;
  email: string | null;
  role: string;
  isActive: boolean | null;
};

const ROLES = [
  { value: "admin", label: "Admin", description: "Full access to all features" },
  { value: "pm", label: "Project Manager", description: "Manage deals, projects, and team assignments" },
  { value: "team_member", label: "Team Member", description: "View and update assigned projects" },
  { value: "viewer", label: "Viewer", description: "Read-only access to all data" },
];

const createUserFormSchema = z.object({
  username: z.string().min(2, "Username must be at least 2 characters"),
  password: z.string().min(4, "Password must be at least 4 characters"),
  name: z.string().optional().nullable(),
  email: z.string().email("Invalid email").optional().or(z.literal("")).nullable(),
  role: z.string().default("viewer"),
  isActive: z.boolean().default(true),
});

const editUserFormSchema = createUserFormSchema.extend({
  password: z.string().optional().or(z.literal("")),
});

type UserFormValues = z.infer<typeof createUserFormSchema>;

function getRoleBadge(role: string) {
  switch (role) {
    case "admin":
      return <Badge variant="default" className="no-default-hover-elevate" data-testid="badge-role"><ShieldCheck className="h-3 w-3 mr-1" />Admin</Badge>;
    case "pm":
      return <Badge variant="secondary" className="no-default-hover-elevate" data-testid="badge-role"><Shield className="h-3 w-3 mr-1" />Project Manager</Badge>;
    case "team_member":
      return <Badge variant="outline" className="no-default-hover-elevate" data-testid="badge-role"><Shield className="h-3 w-3 mr-1" />Team Member</Badge>;
    case "viewer":
      return <Badge variant="outline" className="no-default-hover-elevate" data-testid="badge-role"><Eye className="h-3 w-3 mr-1" />Viewer</Badge>;
    default:
      return <Badge variant="secondary" className="no-default-hover-elevate" data-testid="badge-role">{role}</Badge>;
  }
}

export default function UserManagement() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserResponse | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserResponse | null>(null);

  const { data: users, isLoading } = useQuery<UserResponse[]>({
    queryKey: ["/api/users"],
  });

  const form = useForm<UserFormValues>({
    resolver: zodResolver(editingUser ? editUserFormSchema : createUserFormSchema),
    defaultValues: {
      username: "",
      password: "",
      name: "",
      email: "",
      role: "viewer",
      isActive: true,
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: UserFormValues) => apiRequest("POST", "/api/users", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "User created successfully" });
      closeDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Failed to create user", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: Partial<UserFormValues>) =>
      apiRequest("PATCH", `/api/users/${editingUser!.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "User updated successfully" });
      closeDialog();
    },
    onError: (error: Error) => {
      toast({ title: "Failed to update user", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({ title: "User deleted successfully" });
      setDeletingUser(null);
    },
    onError: (error: Error) => {
      toast({ title: "Failed to delete user", description: error.message, variant: "destructive" });
    },
  });

  function closeDialog() {
    setDialogOpen(false);
    setEditingUser(null);
    form.reset({
      username: "",
      password: "",
      name: "",
      email: "",
      role: "viewer",
      isActive: true,
    });
  }

  function openAddDialog() {
    setEditingUser(null);
    form.reset({
      username: "",
      password: "",
      name: "",
      email: "",
      role: "viewer",
      isActive: true,
    });
    setDialogOpen(true);
  }

  function openEditDialog(user: UserResponse) {
    setEditingUser(user);
    form.reset({
      username: user.username,
      password: "",
      name: user.name ?? "",
      email: user.email ?? "",
      role: user.role,
      isActive: user.isActive ?? true,
    });
    setDialogOpen(true);
  }

  function onSubmit(data: UserFormValues) {
    if (editingUser) {
      const updateData: Partial<UserFormValues> = { ...data };
      if (!updateData.password) {
        delete updateData.password;
      }
      updateMutation.mutate(updateData);
    } else {
      createMutation.mutate(data);
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">User Management</h1>
          <p className="text-muted-foreground" data-testid="text-page-subtitle">
            Manage users and their roles
          </p>
        </div>
        <Button onClick={openAddDialog} data-testid="button-add-user">
          <Plus className="mr-2 h-4 w-4" />
          Add User
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-2">
        {ROLES.map((role) => {
          const count = users?.filter((u) => u.role === role.value).length ?? 0;
          return (
            <div key={role.value} className="flex items-center gap-3 rounded-md border p-3" data-testid={`stat-role-${role.value}`}>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{role.label}</p>
                <p className="text-xs text-muted-foreground">{role.description}</p>
              </div>
              <span className="text-2xl font-bold tabular-nums" data-testid={`text-role-count-${role.value}`}>{count}</span>
            </div>
          );
        })}
      </div>

      {isLoading ? (
        <div className="space-y-3" data-testid="loading-skeleton">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : !users || users.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground" data-testid="empty-state">
          <ShieldAlert className="h-12 w-12 mb-4" />
          <p className="text-lg font-medium">No users found</p>
          <p className="text-sm">Add your first user to get started.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Username</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[100px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id} data-testid={`row-user-${user.id}`}>
                  <TableCell className="font-medium" data-testid={`text-user-username-${user.id}`}>
                    {user.username}
                  </TableCell>
                  <TableCell data-testid={`text-user-name-${user.id}`}>
                    {user.name || "---"}
                  </TableCell>
                  <TableCell className="text-muted-foreground" data-testid={`text-user-email-${user.id}`}>
                    {user.email || "---"}
                  </TableCell>
                  <TableCell data-testid={`cell-user-role-${user.id}`}>
                    {getRoleBadge(user.role)}
                  </TableCell>
                  <TableCell data-testid={`badge-user-status-${user.id}`}>
                    <Badge
                      variant={user.isActive ? "default" : "secondary"}
                      className={`no-default-hover-elevate ${user.isActive ? "bg-emerald-600 text-white" : ""}`}
                    >
                      {user.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openEditDialog(user)}
                        data-testid={`button-edit-user-${user.id}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setDeletingUser(user)}
                        data-testid={`button-delete-user-${user.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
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
        <DialogContent data-testid="dialog-user-form">
          <DialogHeader>
            <DialogTitle data-testid="text-dialog-title">
              {editingUser ? "Edit User" : "Add User"}
            </DialogTitle>
            <DialogDescription>
              {editingUser
                ? "Update the user details below. Leave password empty to keep it unchanged."
                : "Fill in the details to create a new user."}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl>
                        <Input {...field} data-testid="input-user-username" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{editingUser ? "New Password" : "Password"}</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder={editingUser ? "Leave empty to keep current" : ""}
                          {...field}
                          data-testid="input-user-password"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value ?? ""} data-testid="input-user-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} value={field.value ?? ""} data-testid="input-user-email" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Role</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-user-role">
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {ROLES.map((role) => (
                          <SelectItem key={role.value} value={role.value} data-testid={`option-role-${role.value}`}>
                            {role.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={closeDialog} data-testid="button-cancel-user">
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending} data-testid="button-submit-user">
                  {isPending
                    ? editingUser ? "Updating..." : "Creating..."
                    : editingUser ? "Update User" : "Add User"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingUser} onOpenChange={(open) => { if (!open) setDeletingUser(null); }}>
        <AlertDialogContent data-testid="dialog-delete-user">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete User</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingUser?.username}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingUser && deleteMutation.mutate(deletingUser.id)}
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
