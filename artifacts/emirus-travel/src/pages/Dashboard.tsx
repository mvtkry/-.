import { useState, useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { useGetDashboardSummary, useGetEmployeePerformance, useGetSalesTrend, useGetRecentActivity, useGetTopCustomers, useGetMe, GetDashboardSummaryPeriod, GetEmployeePerformancePeriod, GetSalesTrendPeriod, GetTopCustomersPeriod } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatCurrency, formatShortDate } from "@/lib/formatters";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer } from "recharts";
import { DollarSign, TrendingUp, CreditCard, Activity, Users, Star } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export default function Dashboard() {
  const { t, language } = useI18n();
  const [period, setPeriod] = useState<GetDashboardSummaryPeriod>("month");
  const { data: currentUser } = useGetMe();
  const isManager = currentUser?.role === "manager";

  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary({ period }, { query: { queryKey: ["dashboard-summary", period] } });
  const { data: employeePerf, isLoading: isLoadingPerf } = useGetEmployeePerformance({ period: period as GetEmployeePerformancePeriod }, { query: { queryKey: ["dashboard-employee-perf", period], enabled: isManager } });
  const { data: salesTrend, isLoading: isLoadingTrend } = useGetSalesTrend({ period: period as GetSalesTrendPeriod }, { query: { queryKey: ["dashboard-sales-trend", period] } });
  const { data: recentActivity, isLoading: isLoadingActivity } = useGetRecentActivity({ limit: 5 }, { query: { queryKey: ["dashboard-recent-activity"] } });
  const { data: topCustomers, isLoading: isLoadingCustomers } = useGetTopCustomers({ limit: 5, period: period as GetTopCustomersPeriod }, { query: { queryKey: ["dashboard-top-customers", period] } });

  const chartData = useMemo(() => {
    if (!salesTrend) return [];
    return salesTrend.map(point => ({
      ...point,
      displayDate: formatShortDate(point.date, language)
    }));
  }, [salesTrend, language]);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-3xl font-serif font-bold text-foreground">{t("dashboard.title")}</h1>
        <div className="w-full sm:w-48">
          <Select value={period} onValueChange={(val: any) => setPeriod(val)}>
            <SelectTrigger>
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">{t("dashboard.totalSales")}</CardTitle>
            <DollarSign className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? (
              <div className="h-8 w-24 bg-muted animate-pulse rounded"></div>
            ) : (
              <div className="text-2xl font-bold font-sans">
                {formatCurrency(summary?.totalSales || 0, "AED", language)}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">{t("dashboard.totalProfit")}</CardTitle>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? (
              <div className="h-8 w-24 bg-muted animate-pulse rounded"></div>
            ) : (
              <div className="text-2xl font-bold font-sans text-emerald-600">
                {formatCurrency(summary?.totalProfit || 0, "AED", language)}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">{t("dashboard.totalCost")}</CardTitle>
            <CreditCard className="w-4 h-4 text-accent" />
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? (
              <div className="h-8 w-24 bg-muted animate-pulse rounded"></div>
            ) : (
              <div className="text-2xl font-bold font-sans">
                {formatCurrency(summary?.totalCost || 0, "AED", language)}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">{t("dashboard.invoices")}</CardTitle>
            <Activity className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? (
              <div className="h-8 w-16 bg-muted animate-pulse rounded"></div>
            ) : (
              <div className="text-2xl font-bold font-sans">{summary?.invoiceCount || 0}</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="col-span-1 lg:col-span-2 shadow-sm border-border hover-elevate">
          <CardHeader>
            <CardTitle>{t("dashboard.salesTrend")}</CardTitle>
          </CardHeader>
          <CardContent className="h-80">
            {isLoadingTrend ? (
              <div className="w-full h-full flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis 
                    dataKey="displayDate" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                    dy={10}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                    tickFormatter={(val) => `${val / 1000}k`}
                  />
                  <RechartsTooltip 
                    contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))', boxShadow: 'var(--shadow-md)' }}
                    formatter={(value: number) => [formatCurrency(value, "AED", language), t("common.sales")]}
                    labelFormatter={(label) => label}
                  />
                  <Area type="monotone" dataKey="sales" stroke="hsl(var(--primary))" strokeWidth={3} fillOpacity={1} fill="url(#colorSales)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                {t("common.noData")}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-1 shadow-sm border-border hover-elevate">
          <CardHeader>
            <CardTitle>{t("dashboard.topCustomers")}</CardTitle>
            <CardDescription>{t("dashboard.period." + period)}</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingCustomers ? (
              <div className="space-y-4">
                {[1, 2, 3, 4, 5].map(i => (
                  <div key={i} className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-muted animate-pulse"></div>
                    <div className="space-y-2 flex-1">
                      <div className="h-4 bg-muted rounded w-24 animate-pulse"></div>
                      <div className="h-3 bg-muted rounded w-16 animate-pulse"></div>
                    </div>
                  </div>
                ))}
              </div>
            ) : topCustomers && topCustomers.length > 0 ? (
              <div className="space-y-6">
                {topCustomers.map((customer, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9 border border-border">
                        <AvatarFallback className="bg-primary/5 text-primary text-xs font-bold">
                          {customer.customerName.substring(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium leading-none">{customer.customerName}</p>
                        <p className="text-xs text-muted-foreground">{customer.invoiceCount} {t("common.invoices").toLowerCase()}</p>
                      </div>
                    </div>
                    <div className="font-semibold text-sm">
                      {formatCurrency(customer.totalSales, "AED", language)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-muted-foreground py-8">{t("common.noData")}</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className={`grid grid-cols-1 gap-6 ${isManager ? "lg:grid-cols-2" : ""}`}>
        {isManager && (
          <Card className="shadow-sm border-border hover-elevate">
            <CardHeader>
              <CardTitle>{t("dashboard.employeePerformance")}</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingPerf ? (
                <div className="space-y-4 py-2">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="h-12 bg-muted animate-pulse rounded"></div>
                  ))}
                </div>
              ) : employeePerf && employeePerf.length > 0 ? (
                <div className="space-y-4">
                  {employeePerf.map((emp) => (
                    <div key={emp.userId} className="flex items-center p-3 rounded-lg bg-card border border-border">
                      <div className="flex-shrink-0 w-8 text-center font-bold text-muted-foreground">
                        #{emp.rank}
                      </div>
                      <Avatar className="h-10 w-10 mx-3 border border-border">
                        <AvatarFallback className="bg-accent/10 text-accent font-bold">
                          {emp.fullName.substring(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{emp.fullName}</p>
                        <p className="text-xs text-muted-foreground">{emp.invoiceCount} {t("common.invoices").toLowerCase()}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-emerald-600">{formatCurrency(emp.totalProfit, "AED", language)}</p>
                        <p className="text-xs text-muted-foreground">{t("common.profit")}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center text-muted-foreground py-8">{t("common.noData")}</div>
              )}
            </CardContent>
          </Card>
        )}

        <Card className="shadow-sm border-border hover-elevate">
          <CardHeader>
            <CardTitle>{t("dashboard.recentActivity")}</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingActivity ? (
              <div className="space-y-6">
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className="flex gap-4">
                    <div className="w-2 h-2 mt-2 rounded-full bg-muted animate-pulse"></div>
                    <div className="space-y-2 flex-1">
                      <div className="h-4 bg-muted rounded w-3/4 animate-pulse"></div>
                      <div className="h-3 bg-muted rounded w-1/2 animate-pulse"></div>
                    </div>
                  </div>
                ))}
              </div>
            ) : recentActivity && recentActivity.length > 0 ? (
              <div className="space-y-6 relative before:absolute before:inset-0 before:ml-2 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-border before:to-transparent ltr:before:left-1 rtl:before:right-1 md:before:left-4 md:before:right-auto rtl:md:before:right-4 rtl:md:before:left-auto">
                {recentActivity.map((activity, i) => (
                  <div key={i} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                    <div className="flex items-center justify-center w-6 h-6 rounded-full border-2 border-white bg-primary text-white shadow shrink-0 ltr:md:order-1 ltr:md:group-odd:-translate-x-1/2 ltr:md:group-even:translate-x-1/2 rtl:md:order-1 rtl:md:group-odd:translate-x-1/2 rtl:md:group-even:-translate-x-1/2 relative z-10">
                      <Activity className="w-3 h-3" />
                    </div>
                    <div className="w-[calc(100%-2rem)] md:w-[calc(50%-1.5rem)] p-3 rounded-lg border border-border bg-card shadow-sm">
                      <div className="flex justify-between items-start mb-1">
                        <span className="font-semibold text-sm">{activity.invoiceNumber}</span>
                        <span className="text-xs text-muted-foreground">{formatShortDate(activity.createdAt, language)}</span>
                      </div>
                      <div className="text-sm text-foreground">
                        {activity.action === 'CREATE' ? 'Created invoice for' : 'Updated invoice for'}{" "}
                        <span className="font-medium text-primary">{activity.customerName}</span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-1 flex justify-between">
                        <span>by {activity.employeeName}</span>
                        <span className="font-medium text-foreground">{formatCurrency(activity.saleAmount, activity.currency as any, language)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-muted-foreground py-8">{t("common.noData")}</div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
