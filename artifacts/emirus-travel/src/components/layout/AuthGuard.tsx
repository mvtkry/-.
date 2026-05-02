import { ReactNode, useEffect } from "react";
import { useLocation } from "wouter";
import { useGetMe } from "@workspace/api-client-react";

export function AuthGuard({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const { data: user, isLoading, error } = useGetMe({
    query: {
      retry: false,
      staleTime: 5 * 60 * 1000,
    },
  });

  useEffect(() => {
    if (!isLoading) {
      if (error || !user) {
        if (location !== "/login") {
          setLocation("/login");
        }
      } else if (user.requiresPasswordChange && location !== "/profile") {
        setLocation("/profile");
      } else if (location === "/login" && user) {
        setLocation("/dashboard");
      } else if (location === "/" && user) {
        setLocation("/dashboard");
      }
    }
  }, [user, isLoading, error, location, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // If user is not logged in and not on login page, render nothing (effect will redirect)
  if (!user && location !== "/login") {
    return null;
  }

  return <>{children}</>;
}
