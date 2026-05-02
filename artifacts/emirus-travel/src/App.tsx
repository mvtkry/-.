import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { I18nProvider } from "@/lib/i18n";
import { AuthGuard } from "@/components/layout/AuthGuard";
import { AppLayout } from "@/components/layout/AppLayout";
import NotFound from "@/pages/not-found";

import LoginPage from "@/pages/Login";
import DashboardPage from "@/pages/Dashboard";
import ProfilePage from "@/pages/Profile";
import InvoicesPage from "@/pages/Invoices";
import InvoiceNewPage from "@/pages/InvoiceNew";
import InvoiceDetailPage from "@/pages/InvoiceDetail";
import EmployeesPage from "@/pages/Employees";
import UsersPage from "@/pages/Users";
import AuditPage from "@/pages/Audit";
import SuppliersPage from "@/pages/Suppliers";
import AccountsPage from "@/pages/Accounts";
import AccountStatementPage from "@/pages/AccountStatement";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />
      
      <Route path="*">
        <AuthGuard>
          <AppLayout>
            <Switch>
              <Route path="/dashboard" component={DashboardPage} />
              <Route path="/profile" component={ProfilePage} />
              <Route path="/invoices" component={InvoicesPage} />
              <Route path="/invoices/new" component={InvoiceNewPage} />
              <Route path="/invoices/:id" component={InvoiceDetailPage} />
              <Route path="/employees" component={EmployeesPage} />
              <Route path="/users" component={UsersPage} />
              <Route path="/audit" component={AuditPage} />
              <Route path="/suppliers" component={SuppliersPage} />
              <Route path="/accounts" component={AccountsPage} />
              <Route path="/accounts/:id" component={AccountStatementPage} />
              <Route component={NotFound} />
            </Switch>
          </AppLayout>
        </AuthGuard>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <I18nProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </I18nProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
