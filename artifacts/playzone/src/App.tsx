import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/context/AuthContext";
import NotFound from "@/pages/not-found";

import PublicBoard from "@/pages/PublicBoard";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Members from "@/pages/Members";
import Employees from "@/pages/Employees";
import PsUnits from "@/pages/PsUnits";
import Sessions from "@/pages/Sessions";
import Receipt from "@/pages/Receipt";
import { AppLayout } from "@/components/layout/AppLayout";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/" component={PublicBoard} />
      <Route path="/login" component={Login} />
      <Route path="/sessions/:id/receipt" component={Receipt} />
      
      <Route path="/dashboard">
        <AppLayout><Dashboard /></AppLayout>
      </Route>
      <Route path="/members">
        <AppLayout><Members /></AppLayout>
      </Route>
      <Route path="/employees">
        <AppLayout><Employees /></AppLayout>
      </Route>
      <Route path="/ps-units">
        <AppLayout><PsUnits /></AppLayout>
      </Route>
      <Route path="/sessions">
        <AppLayout><Sessions /></AppLayout>
      </Route>
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <Router />
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
