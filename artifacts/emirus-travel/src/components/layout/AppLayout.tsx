import { ReactNode } from "react";
import { useLocation, Link } from "wouter";
import { useI18n } from "@/lib/i18n";
import { useGetMe, useLogout } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { 
  LayoutDashboard, 
  FileText, 
  Users, 
  UserCircle, 
  LogOut, 
  Globe,
  Settings,
  Menu,
  ShieldAlert,
  Building2,
  BookOpen
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export function AppLayout({ children }: { children: ReactNode }) {
  const { t, language, setLanguage, dir } = useI18n();
  const [location, setLocation] = useLocation();
  const { data: user } = useGetMe();
  const logoutMutation = useLogout();

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSuccess: () => {
        setLocation("/login");
      }
    });
  };

  const toggleLanguage = () => {
    setLanguage(language === "en" ? "ar" : "en");
  };

  if (!user) return <>{children}</>;

  const isManager = user.role === "manager";

  const navItems = [
    ...(isManager ? [{
      path: "/dashboard",
      label: t("common.dashboard"),
      icon: LayoutDashboard
    }] : []),
    {
      path: "/invoices",
      label: t("common.invoices"),
      icon: FileText
    },
    {
      path: "/accounts",
      label: language === "ar" ? "الحسابات" : "Accounts",
      icon: BookOpen
    },
    ...(isManager ? [
      {
        path: "/employees",
        label: t("common.employees"),
        icon: Users
      },
      {
        path: "/suppliers",
        label: language === "ar" ? "الموردين" : "Suppliers",
        icon: Building2
      },
      {
        path: "/users",
        label: t("common.users"),
        icon: Settings
      },
      {
        path: "/audit",
        label: t("common.audit"),
        icon: ShieldAlert
      }
    ] : [])
  ];

  return (
    <div className="flex h-screen bg-secondary/30 overflow-hidden" dir={dir}>
      {/* Sidebar */}
      <aside className="w-64 bg-sidebar border-r border-sidebar-border hidden md:flex flex-col">
        <div className="h-16 flex items-center px-6 border-b border-sidebar-border">
          <Link href="/dashboard" className="flex items-center gap-2">
            <span className="font-serif font-bold text-2xl text-primary tracking-tight">EMIRUS</span>
            <span className="font-sans font-semibold text-lg text-foreground tracking-widest mt-1">TRAVEL</span>
          </Link>
        </div>

        <nav className="flex-1 py-6 px-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location.startsWith(item.path);
            return (
              <Link 
                key={item.path} 
                href={item.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                  isActive 
                    ? "bg-primary text-primary-foreground font-medium shadow-md" 
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                }`}
              >
                <item.icon className={`w-5 h-5 ${isActive ? "text-primary-foreground" : "text-muted-foreground"}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-sidebar-border">
          <div className="flex items-center justify-between mb-4">
            <Button variant="ghost" size="sm" onClick={toggleLanguage} className="w-full justify-start text-muted-foreground hover:text-foreground">
              <Globe className="w-4 h-4 ltr:mr-2 rtl:ml-2" />
              {language === "en" ? "العربية" : "English"}
            </Button>
          </div>
          
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="w-full justify-start h-auto p-2">
                <div className="flex items-center gap-3">
                  <Avatar className="w-10 h-10 border border-primary/20">
                    <AvatarFallback className="bg-primary/10 text-primary font-bold">
                      {user.fullName.substring(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col items-start text-sm">
                    <span className="font-semibold text-foreground truncate max-w-[120px]">
                      {language === "ar" && user.fullNameAr ? user.fullNameAr : user.fullName}
                    </span>
                    <span className="text-xs text-muted-foreground capitalize">{t(`users.${user.role}`)}</span>
                  </div>
                </div>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onClick={() => setLocation("/profile")} className="cursor-pointer">
                <UserCircle className="w-4 h-4 mr-2" />
                {t("common.profile")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-destructive focus:text-destructive">
                <LogOut className="w-4 h-4 mr-2" />
                {t("common.logout")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Mobile Header */}
        <header className="h-16 bg-card border-b border-border flex items-center justify-between px-4 md:hidden">
          <div className="flex items-center gap-2">
            <span className="font-serif font-bold text-xl text-primary tracking-tight">EMIRUS</span>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="w-6 h-6 text-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {navItems.map((item) => (
                <DropdownMenuItem key={item.path} onClick={() => setLocation(item.path)}>
                  <item.icon className="w-4 h-4 mr-2" />
                  {item.label}
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem onClick={toggleLanguage}>
                <Globe className="w-4 h-4 mr-2" />
                {language === "en" ? "العربية" : "English"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleLogout} className="text-destructive">
                <LogOut className="w-4 h-4 mr-2" />
                {t("common.logout")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-auto p-4 md:p-8 bg-[#F9FAFB]">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
