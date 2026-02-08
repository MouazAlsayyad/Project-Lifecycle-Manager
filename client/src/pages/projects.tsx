import { useState, useMemo, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { FolderKanban, Calendar, DollarSign, Eye, GripVertical } from "lucide-react";
import { DragDropContext, Droppable, Draggable, type DropResult } from "@hello-pangea/dnd";
import type { Project, Client } from "@shared/schema";
import { formatDate } from "@/lib/utils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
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

const COLUMNS = [
  { id: "active", label: "Active" },
  { id: "on_hold", label: "On Hold" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

function formatCurrency(value: number | null | undefined): string {
  if (value == null) return "$0.00";
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getStatusColor(status: string): string {
  switch (status) {
    case "active": return "text-blue-600 dark:text-blue-400";
    case "on_hold": return "text-amber-600 dark:text-amber-400";
    case "completed": return "text-emerald-600 dark:text-emerald-400";
    case "cancelled": return "text-red-500 dark:text-red-400";
    default: return "text-muted-foreground";
  }
}

function getColumnHeaderAccent(status: string): string {
  switch (status) {
    case "active": return "bg-blue-500";
    case "on_hold": return "bg-amber-500";
    case "completed": return "bg-emerald-500";
    case "cancelled": return "bg-red-500";
    default: return "bg-muted-foreground";
  }
}

export default function Projects() {
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const { data: projects, isLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await apiRequest("PATCH", `/api/projects/${id}`, { status });
    },
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: ["/api/projects"] });
      const previous = queryClient.getQueryData<Project[]>(["/api/projects"]);
      queryClient.setQueryData<Project[]>(["/api/projects"], (old) =>
        old?.map((p) => (p.id === id ? { ...p, status } : p))
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["/api/projects"], context.previous);
      }
      toast({ title: "Failed to update project status", variant: "destructive" });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
    },
  });

  const clientMap = useMemo(() => {
    const map = new Map<string, string>();
    clients?.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [clients]);

  const columnData = useMemo(() => {
    const groups: Record<string, Project[]> = {};
    COLUMNS.forEach((col) => { groups[col.id] = []; });
    projects?.forEach((p) => {
      if (groups[p.status]) groups[p.status].push(p);
      else groups["active"].push(p);
    });
    return groups;
  }, [projects]);

  const onDragEnd = useCallback((result: DropResult) => {
    const { destination, draggableId } = result;
    if (!destination) return;
    const newStatus = destination.droppableId;
    const project = projects?.find((p) => p.id === draggableId);
    if (!project || project.status === newStatus) return;
    updateStatusMutation.mutate({ id: draggableId, status: newStatus });
  }, [projects, updateStatusMutation]);

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="flex gap-4 overflow-x-auto">
          {COLUMNS.map((col) => (
            <Skeleton key={col.id} className="h-[500px] w-72 shrink-0" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 h-full flex flex-col">
      <div>
        <h1 className="text-2xl font-bold" data-testid="text-page-title">Projects</h1>
        <p className="text-muted-foreground" data-testid="text-page-subtitle">
          Track project execution and budgets
        </p>
      </div>

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-4 overflow-x-auto flex-1 pb-4" data-testid="kanban-board">
          {COLUMNS.map((column) => {
            const items = columnData[column.id] || [];
            return (
              <div
                key={column.id}
                className="flex flex-col w-72 shrink-0"
                data-testid={`column-${column.id}`}
              >
                <div className="flex items-center gap-2 mb-3 px-1">
                  <div className={`h-2 w-2 rounded-full ${getColumnHeaderAccent(column.id)}`} />
                  <span className={`text-sm font-semibold uppercase tracking-wide ${getStatusColor(column.id)}`}>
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
                      {items.map((project, index) => {
                        const budgetUsage = project.totalBudget
                          ? Math.min(((project.actualSpent ?? 0) / project.totalBudget) * 100, 100)
                          : 0;

                        return (
                          <Draggable key={project.id} draggableId={project.id} index={index}>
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
                                  data-testid={`card-project-${project.id}`}
                                >
                                  <CardHeader className="flex flex-row items-start gap-2 pb-2 p-3">
                                    <div
                                      {...provided.dragHandleProps}
                                      className="mt-0.5 cursor-grab active:cursor-grabbing text-muted-foreground/50 hover:text-muted-foreground"
                                      data-testid={`drag-handle-${project.id}`}
                                    >
                                      <GripVertical className="h-4 w-4" />
                                    </div>
                                    <div className="space-y-1 min-w-0 flex-1">
                                      <CardTitle className="text-sm">
                                        <Link href={`/projects/${project.id}`} data-testid={`link-project-${project.id}`}>
                                          <span className="hover:underline cursor-pointer">{project.name}</span>
                                        </Link>
                                      </CardTitle>
                                      <p className="text-xs text-muted-foreground" data-testid={`text-project-client-${project.id}`}>
                                        {clientMap.get(project.clientId) ?? "Unknown"}
                                      </p>
                                    </div>
                                  </CardHeader>
                                  <CardContent className="space-y-2 text-xs p-3 pt-0">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-muted-foreground flex items-center gap-1">
                                        <DollarSign className="h-3 w-3" />
                                        Budget
                                      </span>
                                      <span className="font-medium" data-testid={`text-project-budget-${project.id}`}>
                                        {formatCurrency(project.totalBudget)}
                                      </span>
                                    </div>
                                    <Progress value={budgetUsage} className="h-1.5" data-testid={`progress-budget-${project.id}`} />
                                    <div className="flex items-center gap-1 text-muted-foreground">
                                      <Calendar className="h-3 w-3" />
                                      <span data-testid={`text-project-dates-${project.id}`}>
                                        {formatDate(project.startDate)}
                                      </span>
                                    </div>
                                  </CardContent>
                                  <CardFooter className="gap-1 flex-wrap p-3 pt-0">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => navigate(`/projects/${project.id}`)}
                                      data-testid={`button-view-project-${project.id}`}
                                      className="h-7 text-xs"
                                    >
                                      <Eye className="mr-1 h-3 w-3" />
                                      Details
                                    </Button>
                                  </CardFooter>
                                </Card>
                              </div>
                            )}
                          </Draggable>
                        );
                      })}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            );
          })}
        </div>
      </DragDropContext>
    </div>
  );
}
