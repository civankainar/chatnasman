import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import AdminPanel from "@/pages/admin";
import AdminLogin from "@/pages/admin-login";
import Extensions from "@/pages/extensions";
import SecurityDashboard from "@/pages/SecurityDashboard";
import ControlPanel from "@/pages/control";

function Router() {
  return (
    <Switch>
      <Route path="/admin" component={AdminPanel} />
      <Route path="/extensions" component={Extensions} />
      <Route path="/security" component={SecurityDashboard} />
      <Route path="/control" component={ControlPanel} />
      <Route path="/" component={AdminPanel} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
