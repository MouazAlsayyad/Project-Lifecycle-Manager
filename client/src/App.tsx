import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { LogOut } from "lucide-react";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import Deals from "@/pages/deals";
import DealDetail from "@/pages/deal-detail";
import Projects from "@/pages/projects";
import ProjectDetail from "@/pages/project-detail";
import Clients from "@/pages/clients";
import PriceList from "@/pages/price-list";
import Employees from "@/pages/employees";
import SettingsPage from "@/pages/settings";
import UserManagement from "@/pages/user-management";
import Login from "@/pages/login";
import CustomerProjects from "@/pages/customer-projects";
import CustomerProjectDetail from "@/pages/customer-project-detail";
import { Skeleton } from "@/components/ui/skeleton";

function InternalRouter() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/deals" component={Deals} />
      <Route path="/deals/:id" component={DealDetail} />
      <Route path="/projects" component={Projects} />
      <Route path="/projects/:id" component={ProjectDetail} />
      <Route path="/clients" component={Clients} />
      <Route path="/price-list" component={PriceList} />
      <Route path="/employees" component={Employees} />
      <Route path="/settings" component={SettingsPage} />
      <Route path="/users" component={UserManagement} />
      <Route component={NotFound} />
    </Switch>
  );
}

function CustomerRouter() {
  return (
    <Switch>
      <Route path="/portal" component={CustomerProjects} />
      <Route path="/portal/projects/:id" component={CustomerProjectDetail} />
      <Route>{() => <Redirect to="/portal" />}</Route>
    </Switch>
  );
}

function InternalLayout() {
  const { logout, user } = useAuth();
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={style as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 overflow-hidden">
          <header className="flex items-center justify-between gap-2 p-3 border-b bg-background sticky top-0 z-50">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            <div className="flex items-center gap-2">
              {user && (
                <span className="text-sm text-muted-foreground" data-testid="text-current-user">
                  {user.name || user.username}
                </span>
              )}
              <ThemeToggle />
              <Button variant="ghost" size="icon" onClick={logout} data-testid="button-logout">
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </header>
          <main className="flex-1 overflow-auto">
            <InternalRouter />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function CustomerLayout() {
  const { logout, user } = useAuth();

  return (
    <div className="flex flex-col h-screen">
      <header className="flex items-center justify-between gap-2 p-3 border-b bg-background sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground text-sm font-bold">
            V
          </div>
          <span className="text-lg font-semibold">Vision</span>
        </div>
        <div className="flex items-center gap-2">
          {user && (
            <span className="text-sm text-muted-foreground" data-testid="text-current-user">
              {user.name || user.username}
            </span>
          )}
          <ThemeToggle />
          <Button variant="ghost" size="icon" onClick={logout} data-testid="button-logout">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>
      <main className="flex-1 overflow-auto">
        <CustomerRouter />
      </main>
    </div>
  );
}

function AppContent() {
  const { user, isLoading, isCustomer, isInternalUser } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="space-y-4 text-center">
          <Skeleton className="h-10 w-10 rounded-md mx-auto" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  if (isCustomer) {
    return <CustomerLayout />;
  }

  if (isInternalUser) {
    return <InternalLayout />;
  }

  return <Login />;
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AuthProvider>
            <AppContent />
          </AuthProvider>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
