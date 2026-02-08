import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { ArrowLeft, Calendar, CheckCircle, FolderKanban } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { formatDate } from "@/lib/utils";
import type { ProjectMilestone } from "@shared/schema";

interface CustomerProject {
  id: string;
  name: string;
  status: string;
  managedBy: string | null;
  startDate: string | null;
  endDate: string | null;
  dealId: string;
  clientId: string;
}

function getStatusBadge(status: string) {
  switch (status) {
    case "active":
      return <Badge variant="default" data-testid="badge-project-status">Active</Badge>;
    case "on_hold":
      return <Badge variant="secondary" data-testid="badge-project-status">On Hold</Badge>;
    case "completed":
      return <Badge variant="default" className="bg-emerald-600 text-white no-default-hover-elevate" data-testid="badge-project-status">Completed</Badge>;
    default:
      return <Badge variant="secondary" data-testid="badge-project-status">{status}</Badge>;
  }
}

function getMilestoneBadge(status: string) {
  switch (status) {
    case "pending":
      return <Badge variant="secondary">Pending</Badge>;
    case "in_progress":
      return <Badge variant="default">In Progress</Badge>;
    case "completed":
      return <Badge variant="default" className="bg-emerald-600 text-white no-default-hover-elevate">Completed</Badge>;
    case "overdue":
      return <Badge variant="destructive">Overdue</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

export default function CustomerProjectDetail() {
  const params = useParams<{ id: string }>();
  const projectId = params.id;

  const { data: project, isLoading: projectLoading } = useQuery<CustomerProject>({
    queryKey: ["/api/customer/projects", projectId],
  });

  const { data: milestones } = useQuery<ProjectMilestone[]>({
    queryKey: ["/api/customer/projects", projectId, "milestones"],
  });

  if (projectLoading) {
    return (
      <div className="p-6 space-y-6" data-testid="loading-skeleton">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-6 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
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
        <Link href="/portal">
          <Button variant="outline" className="mt-4" data-testid="button-back-projects">
            Back to Projects
          </Button>
        </Link>
      </div>
    );
  }

  const completedMilestones = milestones?.filter((m) => m.status === "completed").length ?? 0;
  const totalMilestones = milestones?.length ?? 0;
  const progressPct = totalMilestones > 0 ? (completedMilestones / totalMilestones) * 100 : 0;

  return (
    <div className="p-6 space-y-6">
      <div className="space-y-2">
        <Link href="/portal">
          <Button variant="ghost" size="sm" data-testid="button-back-projects">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Projects
          </Button>
        </Link>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl font-bold" data-testid="text-project-name">{project.name}</h1>
          {getStatusBadge(project.status)}
        </div>
        {project.managedBy && (
          <p className="text-muted-foreground" data-testid="text-managed-by">Managed by {project.managedBy}</p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card data-testid="card-status">
          <CardHeader className="pb-2">
            <CardDescription>Status</CardDescription>
          </CardHeader>
          <CardContent>
            {getStatusBadge(project.status)}
          </CardContent>
        </Card>
        <Card data-testid="card-timeline">
          <CardHeader className="pb-2">
            <CardDescription>Timeline</CardDescription>
          </CardHeader>
          <CardContent className="text-sm">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span data-testid="text-timeline">
                {formatDate(project.startDate)}
                {project.endDate ? ` - ${formatDate(project.endDate)}` : ""}
              </span>
            </div>
          </CardContent>
        </Card>
        <Card data-testid="card-progress">
          <CardHeader className="pb-2">
            <CardDescription>Progress</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="text-lg font-semibold" data-testid="text-progress">
              {completedMilestones} / {totalMilestones} milestones
            </div>
            <Progress value={progressPct} className="h-2" data-testid="progress-milestones" />
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-semibold" data-testid="text-milestones-heading">Project Milestones</h2>
        {!milestones || milestones.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground" data-testid="empty-milestones">
            <CheckCircle className="h-10 w-10 mb-3" />
            <p className="text-sm">No milestones defined for this project yet.</p>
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
                      <span className="text-muted-foreground">Completion</span>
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
                      <span className="text-muted-foreground">Completed</span>
                      <span className="font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1" data-testid={`text-milestone-completed-${milestone.id}`}>
                        <CheckCircle className="h-3.5 w-3.5" />
                        {formatDate(milestone.completedDate)}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
