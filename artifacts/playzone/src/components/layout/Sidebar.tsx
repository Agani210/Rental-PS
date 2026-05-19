import { Link, useLocation } from "wouter";
import { LayoutDashboard, Users, UserCog, MonitorSmartphone, PlayCircle, LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/sessions", label: "Sessions", icon: PlayCircle },
  { href: "/ps-units", label: "PS Units", icon: MonitorSmartphone },
  { href: "/members", label: "Members", icon: Users },
  { href: "/employees", label: "Employees", icon: UserCog, adminOnly: true },
];

export function Sidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();

  return (
    <div className="w-64 h-screen bg-sidebar border-r border-sidebar-border flex flex-col">
      <div className="p-6">
        <Link href="/">
          <div className="text-2xl font-bold text-primary cursor-pointer uppercase tracking-wider flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-primary text-background flex items-center justify-center">
              <PlayCircle className="w-5 h-5" />
            </div>
            SPAWN ARENA
          </div>
        </Link>
      </div>

      <nav className="flex-1 px-4 space-y-2">
        {navItems.map((item) => {
          if (item.adminOnly && user?.role !== "admin") return null;
          
          const isActive = location.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href}>
              <div
                className={`flex items-center gap-3 px-4 py-3 rounded-md cursor-pointer transition-colors ${
                  isActive
                    ? "bg-primary text-primary-foreground font-medium"
                    : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                }`}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </div>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-sidebar-border">
        <div className="flex items-center gap-3 px-4 py-3 mb-2 rounded-md bg-sidebar-accent text-foreground">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{user?.name}</p>
            <p className="text-xs text-muted-foreground capitalize">{user?.role}</p>
          </div>
        </div>
        <Button 
          variant="outline" 
          className="w-full justify-start text-muted-foreground hover:text-foreground"
          onClick={() => logout()}
        >
          <LogOut className="w-4 h-4 mr-2" />
          Logout
        </Button>
      </div>
    </div>
  );
}
