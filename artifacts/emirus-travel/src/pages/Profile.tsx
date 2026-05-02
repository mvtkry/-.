import { useState, useRef, useCallback, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { useI18n } from "@/lib/i18n";
import { useGetMe } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useChangePassword } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { UserCircle, Shield, KeyRound, CalendarDays, AtSign } from "lucide-react";
import { formatDate } from "@/lib/formatters";

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
  confirmPassword: z.string().min(1, "Confirm password is required"),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export default function Profile() {
  const { t, language } = useI18n();
  const { data: user } = useGetMe();
  const changePasswordMutation = useChangePassword();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const form = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const onSubmit = (values: z.infer<typeof passwordSchema>) => {
    changePasswordMutation.mutate(
      { 
        data: { 
          currentPassword: values.currentPassword, 
          newPassword: values.newPassword 
        } 
      },
      {
        onSuccess: () => {
          toast({
            title: t("common.success"),
            description: "Password updated successfully",
          });
          form.reset();
          if (user?.requiresPasswordChange) {
            setLocation("/dashboard");
          }
        },
        onError: (err) => {
          toast({
            title: t("common.error"),
            description: err.error?.message || err.error?.error || "Failed to update password",
            variant: "destructive",
          });
        }
      }
    );
  };

  if (!user) return null;

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center gap-3 mb-8">
        <UserCircle className="w-8 h-8 text-primary" />
        <h1 className="text-3xl font-serif font-bold text-foreground">{t("profile.title")}</h1>
      </div>

      {user.requiresPasswordChange && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive px-4 py-3 rounded-lg flex items-center gap-3">
          <Shield className="w-5 h-5" />
          <p className="font-medium text-sm">{t("profile.forceChangeMsg")}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-6">
          <Card className="border-border shadow-sm">
            <CardHeader className="bg-secondary/30 pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <UserCircle className="w-5 h-5 text-muted-foreground" />
                {t("profile.myInfo")}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="flex flex-col gap-1 border-b border-border pb-3">
                <span className="text-xs text-muted-foreground flex items-center gap-1"><AtSign className="w-3 h-3"/> {t("profile.username")}</span>
                <span className="font-medium">{user.username}</span>
              </div>
              <div className="flex flex-col gap-1 border-b border-border pb-3">
                <span className="text-xs text-muted-foreground">{t("profile.fullName")}</span>
                <span className="font-medium">{user.fullName}</span>
                {user.fullNameAr && <span className="text-sm text-muted-foreground font-arabic">{user.fullNameAr}</span>}
              </div>
              <div className="flex flex-col gap-1 border-b border-border pb-3">
                <span className="text-xs text-muted-foreground flex items-center gap-1"><Shield className="w-3 h-3"/> {t("profile.role")}</span>
                <span className="font-medium capitalize">{t(`users.${user.role}`)}</span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground flex items-center gap-1"><CalendarDays className="w-3 h-3"/> {t("profile.lastLogin")}</span>
                <span className="text-sm">{user.lastLoginAt ? formatDate(user.lastLoginAt, language) : "-"}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-2">
          <Card className="border-border shadow-sm">
            <CardHeader className="bg-secondary/30 pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-muted-foreground" />
                {t("profile.changePassword")}
              </CardTitle>
              <CardDescription>
                Ensure your account is using a long, random password to stay secure.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                  <FormField
                    control={form.control}
                    name="currentPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("profile.currentPassword")}</FormLabel>
                        <FormControl>
                          <Input type="password" {...field} className="max-w-md bg-background" dir="ltr" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="newPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("profile.newPassword")}</FormLabel>
                        <FormControl>
                          <Input type="password" {...field} className="max-w-md bg-background" dir="ltr" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="confirmPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Confirm Password</FormLabel>
                        <FormControl>
                          <Input type="password" {...field} className="max-w-md bg-background" dir="ltr" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="pt-2">
                    <Button 
                      type="submit" 
                      disabled={changePasswordMutation.isPending}
                      className="min-w-[150px]"
                    >
                      {changePasswordMutation.isPending ? t("common.loading") : t("common.save")}
                    </Button>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
