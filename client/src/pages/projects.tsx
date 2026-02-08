import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { FolderKanban, Calendar, DollarSign, Eye } from "lucide-react";
import type { Project, Client } from "@shared/schema";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "on_hold", label: "On Hold" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

function formatCurrency(value: number | null | undefined): string {
  if (value == null) return "$0.00";
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getStatusBadge(status: string) {
  switch (status) {
    case "active":
      return <Badge variant="default" data-testid="badge-status">Active</Badge>;
    case "on_hold":
      return <Badge variant="secondary" data-testid="badge-status">On Hold</Badge>;
    case "completed":
      return <Badge variant="default" className="bg-emerald-600 text-white no-default-hover-elevate" data-testid="badge-status">Completed</Badge>;
    case "cancelled":
      return <Badge variant="destructive" data-testid="badge-status">Cancelled</Badge>;
    default:
      return <Badge variant="secondary" data-testid="badge-status">{status}</Badge>;
  }
}

export default function Projects() {
  const [, navigate] = useLocation();
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: projects, isLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const filteredProjects = useMemo(() => {
    if (!projects) return [];
    if (statusFilter === "all") return projects;
    return projects.filter((p) => p.status === statusFilter);
  }, [projects, statusFilter]);

  const clientMap = useMemo(() => {
    const map = new Map<string, string>();
    clients?.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [clients]);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold" data-testid="text-page-title">Projects</h1>
        <p className="text-muted-foreground" data-testid="text-page-subtitle">
          Track project execution and budgets
        </p>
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
                <Skeleton key={i} className="h-56 w-full" />
              ))}
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground" data-testid="empty-state">
              <FolderKanban className="h-12 w-12 mb-4" />
              <p className="text-lg font-medium">No projects yet</p>
              <p className="text-sm">Projects are created automatically when deals are approved.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProjects.map((project) => {
                const budgetUsage = project.totalBudget
                  ? Math.min(((project.actualSpent ?? 0) / project.totalBudget) * 100, 100)
                  : 0;

                return (
                  <Card key={project.id} className="hover-elevate" data-testid={`card-project-${project.id}`}>
                    <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
                      <div className="space-y-1 min-w-0 flex-1">
                        <CardTitle className="text-base">
                          <Link href={`/projects/${project.id}`} data-testid={`link-project-${project.id}`}>
                            <span className="hover:underline cursor-pointer">{project.name}</span>
                          </Link>
                        </CardTitle>
                        <p className="text-sm text-muted-foreground" data-testid={`text-project-client-${project.id}`}>
                          {clientMap.get(project.clientId) ?? "Unknown Client"}
                        </p>
                      </div>
                      {getStatusBadge(project.status)}
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <DollarSign className="h-3.5 w-3.5 shrink-0" />
                          <span>Budget:</span>
                        </div>
                        <span className="font-medium" data-testid={`text-project-budget-${project.id}`}>
                          {formatCurrency(project.totalBudget)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground ml-5.5">Spent:</span>
                        <span className="font-medium" data-testid={`text-project-spent-${project.id}`}>
                          {formatCurrency(project.actualSpent)}
                        </span>
                      </div>
                      <Progress value={budgetUsage} className="h-2" data-testid={`progress-budget-${project.id}`} />
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        <span data-testid={`text-project-dates-${project.id}`}>
                          {formatDate(project.startDate)}
                          {project.endDate ? ` - ${formatDate(project.endDate)}` : ""}
                        </span>
                      </div>
                    </CardContent>
                    <CardFooter className="gap-1 flex-wrap">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/projects/${project.id}`)}
                        data-testid={`button-view-project-${project.id}`}
                      >
                        <Eye className="mr-2 h-4 w-4" />
                        View Details
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
