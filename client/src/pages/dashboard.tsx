import { useQuery } from "@tanstack/react-query";
import { format, formatDistanceToNow } from "date-fns";
import { Briefcase, DollarSign, AlertTriangle, FolderOpen, Clock } from "lucide-react";
import type { Project, Activity, Client } from "@shared/schema";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatCurrency(value: number): string {
  return "AED " + value.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function getActivityDotColor(type: string): string {
  if (type.includes("deal")) return "bg-blue-500";
  if (type.includes("project")) return "bg-green-500";
  if (type.includes("milestone")) return "bg-amber-500";
  if (type.includes("client")) return "bg-purple-500";
  return "bg-gray-400";
}

function getProjectProgress(project: Project): number {
  if (!project.totalBudget || project.totalBudget === 0) return 0;
  const spent = project.actualSpent ?? 0;
  return Math.min(Math.round((spent / project.totalBudget) * 100), 100);
}

function getProjectStatus(project: Project): "on_track" | "at_risk" {
  if (project.status === "at_risk") return "at_risk";
  const progress = getProjectProgress(project);
  if (progress > 85) return "at_risk";
  return "on_track";
}

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useQuery<{
    activeProjects: number;
    totalRevenue: number;
    overdueMilestones: number;
  }>({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: projects, isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const { data: activities, isLoading: activitiesLoading } = useQuery<Activity[]>({
    queryKey: ["/api/activities"],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const clientMap = new Map<string, string>();
  if (clients) {
    for (const c of clients) {
      clientMap.set(c.id, c.name);
    }
  }

  const activeProjects = projects?.filter((p) => p.status === "active") ?? [];
  const today = format(new Date(), "EEEE, MMMM d, yyyy");

  return (
    <div className="p-6 space-y-6" data-testid="page-dashboard">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-greeting">
            {getGreeting()}, Admin
          </h1>
          <p className="text-sm text-muted-foreground" data-testid="text-subtitle">
            Here's what's happening with your projects today.
          </p>
        </div>
        <p className="text-sm text-muted-foreground" data-testid="text-current-date">
          {today}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card data-testid="card-active-projects">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Projects
            </CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <>
                <div className="text-2xl font-bold" data-testid="text-active-projects-count">
                  {stats?.activeProjects ?? 0}
                </div>
                <p className="text-xs text-green-600 dark:text-green-400 mt-1" data-testid="text-active-projects-indicator">
                  +2 this week
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-total-revenue">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Revenue
            </CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-28" />
            ) : (
              <>
                <div className="text-2xl font-bold" data-testid="text-total-revenue">
                  {formatCurrency(stats?.totalRevenue ?? 0)}
                </div>
                <p className="text-xs text-green-600 dark:text-green-400 mt-1" data-testid="text-revenue-indicator">
                  ↑ 12% from last month
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-overdue-milestones">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Overdue Milestones
            </CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <Skeleton className="h-8 w-12" />
            ) : (
              <>
                <div className="text-2xl font-bold" data-testid="text-overdue-milestones-count">
                  {stats?.overdueMilestones ?? 0}
                </div>
                <button
                  className="text-xs text-blue-600 dark:text-blue-400 mt-1 hover:underline"
                  data-testid="link-view-overdue-details"
                >
                  View details
                </button>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3">
          <Card data-testid="card-active-projects-table">
            <CardHeader>
              <CardTitle className="text-lg">Active Projects</CardTitle>
            </CardHeader>
            <CardContent>
              {projectsLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="flex items-center gap-4">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-3 w-full max-w-[120px]" />
                      <Skeleton className="h-4 w-20" />
                      <Skeleton className="h-5 w-16" />
                    </div>
                  ))}
                </div>
              ) : activeProjects.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center" data-testid="empty-projects">
                  <FolderOpen className="h-10 w-10 text-muted-foreground mb-3" />
                  <p className="text-sm font-medium text-muted-foreground">No projects yet</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Projects will appear here once deals are approved.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Project Name</TableHead>
                      <TableHead>Client</TableHead>
                      <TableHead>Progress</TableHead>
                      <TableHead>Budget</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activeProjects.map((project) => {
                      const progress = getProjectProgress(project);
                      const status = getProjectStatus(project);
                      return (
                        <TableRow key={project.id} data-testid={`row-project-${project.id}`}>
                          <TableCell className="font-medium" data-testid={`text-project-name-${project.id}`}>
                            {project.name}
                          </TableCell>
                          <TableCell className="text-muted-foreground" data-testid={`text-project-client-${project.id}`}>
                            {clientMap.get(project.clientId) ?? "—"}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Progress value={progress} className="h-2 w-20" />
                              <span className="text-xs text-muted-foreground">{progress}%</span>
                            </div>
                          </TableCell>
                          <TableCell data-testid={`text-project-budget-${project.id}`}>
                            {project.totalBudget ? formatCurrency(project.totalBudget) : "—"}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={status === "at_risk" ? "destructive" : "default"}
                              className="text-xs"
                              data-testid={`badge-project-status-${project.id}`}
                            >
                              {status === "at_risk" ? "At Risk" : "On Track"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card data-testid="card-recent-activity">
            <CardHeader>
              <CardTitle className="text-lg">Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              {activitiesLoading ? (
                <div className="space-y-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <Skeleton className="h-2.5 w-2.5 rounded-full mt-1.5 shrink-0" />
                      <div className="space-y-1.5 flex-1">
                        <Skeleton className="h-3 w-full" />
                        <Skeleton className="h-3 w-16" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : !activities || activities.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center" data-testid="empty-activities">
                  <Clock className="h-10 w-10 text-muted-foreground mb-3" />
                  <p className="text-sm font-medium text-muted-foreground">No recent activity</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Activity will be tracked as you work.
                  </p>
                </div>
              ) : (
                <ScrollArea className="h-[360px]">
                  <div className="space-y-4 pr-3">
                    {activities.map((activity) => (
                      <div
                        key={activity.id}
                        className="flex items-start gap-3"
                        data-testid={`activity-item-${activity.id}`}
                      >
                        <div
                          className={`h-2.5 w-2.5 rounded-full mt-1.5 shrink-0 ${getActivityDotColor(activity.type)}`}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm leading-snug" data-testid={`text-activity-desc-${activity.id}`}>
                            {activity.description ?? activity.type}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {activity.timestamp
                              ? formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })
                              : ""}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
