import { useState } from "react";
import { useLocation } from "wouter";
import { useI18n } from "@/lib/i18n";
import { useGetEmployeePerformance, GetEmployeePerformancePeriod } from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/formatters";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, Legend } from "recharts";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Trophy, TrendingUp, DollarSign } from "lucide-react";

export default function Employees() {
  const { t, language } = useI18n();
  const [period, setPeriod] = useState<GetEmployeePerformancePeriod>("month");

  const { data: performance, isLoading } = useGetEmployeePerformance(
    { period }, 
    { query: { queryKey: ["employees", period] } }
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">{t("employees.title")}</h1>
          <p className="text-muted-foreground mt-1">Track and compare team performance</p>
        </div>
        <div className="w-full sm:w-48">
          <Select value={period} onValueChange={(val: any) => setPeriod(val)}>
            <SelectTrigger className="bg-background">
              <SelectValue placeholder={t("dashboard.period.month")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="today">{t("dashboard.period.today")}</SelectItem>
              <SelectItem value="week">{t("dashboard.period.week")}</SelectItem>
              <SelectItem value="month">{t("dashboard.period.month")}</SelectItem>
              <SelectItem value="year">{t("dashboard.period.year")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {performance && performance.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {performance.slice(0, 3).map((emp, idx) => (
            <Card key={emp.userId} className={`border-border shadow-sm relative overflow-hidden ${idx === 0 ? 'bg-primary/5 border-primary/20' : ''}`}>
              {idx === 0 && <div className="absolute top-0 right-0 w-16 h-16 bg-primary/10 rounded-bl-full z-0"></div>}
              <CardContent className="p-6 relative z-10 flex flex-col items-center text-center">
                <div className="relative mb-4">
                  <Avatar className={`h-20 w-20 border-4 ${idx === 0 ? 'border-primary' : idx === 1 ? 'border-zinc-300' : 'border-amber-700/50'}`}>
                    <AvatarFallback className="text-2xl font-bold bg-background text-foreground">
                      {emp.fullName.substring(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className={`absolute -bottom-3 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full flex items-center justify-center font-bold text-white shadow-md ${
                    idx === 0 ? 'bg-primary' : idx === 1 ? 'bg-zinc-400' : 'bg-amber-700/80'
                  }`}>
                    #{emp.rank}
                  </div>
                </div>
                <h3 className="font-bold text-lg">{emp.fullName}</h3>
                <p className="text-xs text-muted-foreground capitalize mb-3">{t(`users.${emp.role}`)}</p>
                <div className="w-full grid grid-cols-2 gap-2 mt-2 pt-4 border-t border-border">
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{t("common.profit")}</p>
                    <p className={`font-bold ${idx === 0 ? 'text-primary' : 'text-emerald-600'}`}>
                      {formatCurrency(emp.totalProfit, "AED", language)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{t("common.sales")}</p>
                    <p className="font-semibold text-foreground">
                      {formatCurrency(emp.totalSales, "AED", language)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card className="border-border shadow-sm">
        <CardHeader className="bg-secondary/30 pb-4 border-b border-border">
          <CardTitle className="text-lg">Performance Chart</CardTitle>
          <CardDescription>Sales vs Profit comparison</CardDescription>
        </CardHeader>
        <CardContent className="pt-6 h-96">
          {isLoading ? (
            <div className="w-full h-full flex items-center justify-center">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : performance && performance.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={performance} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="fullName" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} />
                <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(val) => `${val / 1000}k`} />
                <RechartsTooltip 
                  cursor={{fill: 'hsl(var(--muted)/0.5)'}}
                  contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))', boxShadow: 'var(--shadow-md)' }}
                  formatter={(value: number) => formatCurrency(value, "AED", language)}
                />
                <Legend />
                <Bar yAxisId="left" dataKey="totalSales" name={t("common.sales")} fill="hsl(var(--primary)/0.8)" radius={[4, 4, 0, 0]} maxBarSize={50} />
                <Bar yAxisId="left" dataKey="totalProfit" name={t("common.profit")} fill="hsl(150 80% 40%)" radius={[4, 4, 0, 0]} maxBarSize={50} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted-foreground">{t("common.noData")}</div>
          )}
        </CardContent>
      </Card>

      <Card className="border-border shadow-sm">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead className="w-16 text-center">{t("employees.rank")}</TableHead>
                <TableHead>{t("employees.name")}</TableHead>
                <TableHead>{t("employees.role")}</TableHead>
                <TableHead>{t("employees.invoices")}</TableHead>
                <TableHead className="text-right">{t("employees.totalSales")}</TableHead>
                <TableHead className="text-right">{t("employees.totalProfit")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 6 }).map((_, j) => (
                      <TableCell key={j}><div className="h-5 bg-muted animate-pulse rounded"></div></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : performance && performance.length > 0 ? (
                performance.map((emp) => (
                  <TableRow key={emp.userId} className="hover:bg-muted/50">
                    <TableCell className="text-center font-bold text-muted-foreground">#{emp.rank}</TableCell>
                    <TableCell className="font-medium flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                          {emp.fullName.substring(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      {emp.fullName}
                    </TableCell>
                    <TableCell className="capitalize">{t(`users.${emp.role}`)}</TableCell>
                    <TableCell>{emp.invoiceCount}</TableCell>
                    <TableCell className="text-right font-medium">{formatCurrency(emp.totalSales, "AED", language)}</TableCell>
                    <TableCell className="text-right font-bold text-emerald-600">{formatCurrency(emp.totalProfit, "AED", language)}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                    {t("common.noData")}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
