import { useState } from "react";
import { useLocation } from "wouter";
import { useI18n } from "@/lib/i18n";
import { useLogin } from "@workspace/api-client-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Card, CardContent } from "@/components/ui/card";
import { Globe, Plane } from "lucide-react";

const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export default function LoginPage() {
  const { t, language, setLanguage, dir } = useI18n();
  const [, setLocation] = useLocation();
  const loginMutation = useLogin();
  const [error, setError] = useState<string | null>(null);

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  const onSubmit = (values: z.infer<typeof loginSchema>) => {
    setError(null);
    loginMutation.mutate({ data: values }, {
      onSuccess: (res) => {
        if (res.requiresPasswordChange) {
          setLocation("/profile");
        } else {
          setLocation("/dashboard");
        }
      },
      onError: (err) => {
        setError(err.error?.message || err.error?.error || "Login failed");
      }
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-50 p-4" dir={dir}>
      <div className="absolute top-4 right-4 flex gap-2">
        <Button 
          variant="outline" 
          size="sm" 
          onClick={() => setLanguage(language === "en" ? "ar" : "en")}
          className="bg-white"
        >
          <Globe className="w-4 h-4 ltr:mr-2 rtl:ml-2" />
          {language === "en" ? "العربية" : "English"}
        </Button>
      </div>

      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
            <Plane className="w-8 h-8 text-primary" />
          </div>
          <h1 className="font-serif text-4xl font-bold text-foreground tracking-tight mb-2">
            <span className="text-primary">EMIRUS</span> TRAVEL
          </h1>
          <p className="text-muted-foreground tracking-widest text-sm uppercase">
            Accounting System
          </p>
        </div>

        <Card className="border-0 shadow-2xl bg-white overflow-hidden rounded-xl">
          <div className="h-2 bg-primary w-full"></div>
          <CardContent className="p-8">
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-foreground mb-1">{t("auth.loginTitle")}</h2>
              <p className="text-muted-foreground text-sm">{t("auth.loginSubtitle")}</p>
            </div>

            {error && (
              <div className="mb-6 p-4 bg-destructive/10 text-destructive rounded-lg text-sm font-medium">
                {error}
              </div>
            )}

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-foreground">{t("auth.username")}</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="admin" 
                          {...field} 
                          className="h-12 bg-zinc-50/50" 
                          dir="ltr"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-foreground">{t("auth.password")}</FormLabel>
                      <FormControl>
                        <Input 
                          type="password" 
                          placeholder="••••••••" 
                          {...field} 
                          className="h-12 bg-zinc-50/50"
                          dir="ltr"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button 
                  type="submit" 
                  className="w-full h-12 text-base font-semibold"
                  disabled={loginMutation.isPending}
                >
                  {loginMutation.isPending ? t("auth.loggingIn") : t("auth.signIn")}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
        
        <div className="text-center mt-8 text-sm text-muted-foreground">
          &copy; {new Date().getFullYear()} Emirus Travel. All rights reserved.
        </div>
      </div>
    </div>
  );
}
