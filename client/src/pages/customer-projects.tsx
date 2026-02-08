import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { FolderKanban, Calendar, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/utils";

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
      return <Badge variant="default">Active</Badge>;
    case "on_hold":
      return <Badge variant="secondary">On Hold</Badge>;
    case "completed":
      return <Badge variant="default" className="bg-emerald-600 text-white no-default-hover-elevate">Completed</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

export default function CustomerProjects() {
  const { data: projects, isLoading } = useQuery<CustomerProject[]>({
    queryKey: ["/api/customer/projects"],
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold" data-testid="text-page-title">My Projects</h1>
        <p className="text-muted-foreground">View your active and completed projects</p>
      </div>

      {!projects || projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground" data-testid="empty-state">
          <FolderKanban className="h-12 w-12 mb-4" />
          <p className="text-lg font-medium">No projects found</p>
          <p className="text-sm">You currently have no projects associated with your account.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((project) => (
            <Link key={project.id} href={`/portal/projects/${project.id}`}>
              <Card className="hover-elevate cursor-pointer" data-testid={`card-project-${project.id}`}>
                <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <CardTitle className="text-base" data-testid={`text-project-name-${project.id}`}>{project.name}</CardTitle>
                    {project.managedBy && (
                      <CardDescription>Managed by {project.managedBy}</CardDescription>
                    )}
                  </div>
                  {getStatusBadge(project.status)}
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    <span data-testid={`text-project-dates-${project.id}`}>
                      {formatDate(project.startDate)}
                      {project.endDate ? ` - ${formatDate(project.endDate)}` : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-sm text-primary">
                    <span>View details</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
