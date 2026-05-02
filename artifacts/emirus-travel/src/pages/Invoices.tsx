import { useState } from "react";
import { useLocation, Link } from "wouter";
import { useI18n } from "@/lib/i18n";
import { useGetInvoices, useGetMe } from "@workspace/api-client-react";
import { formatCurrency, formatShortDate } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, Eye, Filter } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function Invoices() {
  const { t, language, dir } = useI18n();
  const [, setLocation] = useLocation();
  const { data: user } = useGetMe();
  
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [currency, setCurrency] = useState<string>("all");
  
  // Debounce search in a real app, but for now just pass it directly
  const { data, isLoading } = useGetInvoices(
    { 
      page, 
      limit: 10, 
      search: search || undefined,
      currency: currency !== "all" ? currency : undefined
    }, 
    { query: { queryKey: ["invoices", page, search, currency] } }
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">{t("invoices.title")}</h1>
          <p className="text-muted-foreground mt-1">Manage and view all invoices</p>
        </div>
        <Button onClick={() => setLocation("/invoices/new")} className="bg-primary hover:bg-primary/90">
          <Plus className="w-4 h-4 mr-2" />
          {t("invoices.newInvoice")}
        </Button>
      </div>

      <Card className="border-border shadow-sm">
        <CardHeader className="bg-secondary/30 pb-4 border-b border-border">
          <div className="flex flex-col sm:flex-row gap-4 items-center">
            <div className="relative w-full sm:max-w-xs">
              <Search className={`absolute ${dir === 'rtl' ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground`} />
              <Input 
                placeholder={t("common.search")} 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`w-full ${dir === 'rtl' ? 'pr-9' : 'pl-9'} bg-background`}
              />
            </div>
            <div className="w-full sm:w-48">
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger className="bg-background">
                  <SelectValue placeholder={t("invoices.currency")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("common.all")} Currencies</SelectItem>
                  <SelectItem value="AED">AED</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="font-semibold">{t("invoices.invoiceNumber")}</TableHead>
                  <TableHead className="font-semibold">{t("invoices.customerName")}</TableHead>
                  <TableHead className="font-semibold">{t("invoices.date")}</TableHead>
                  <TableHead className="font-semibold">{t("invoices.saleAmount")}</TableHead>
                  {user?.role === "manager" && (
                    <TableHead className="font-semibold">{t("common.profit")}</TableHead>
                  )}
                  {user?.role === "manager" && (
                    <TableHead className="font-semibold">{t("invoices.employee")}</TableHead>
                  )}
                  <TableHead className="text-right font-semibold">{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: user?.role === "manager" ? 7 : 5 }).map((_, j) => (
                        <TableCell key={j}><div className="h-5 bg-muted animate-pulse rounded"></div></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : data?.invoices && data.invoices.length > 0 ? (
                  data.invoices.map((invoice) => (
                    <TableRow key={invoice.id} className="hover:bg-muted/50 cursor-pointer" onClick={() => setLocation(`/invoices/${invoice.id}`)}>
                      <TableCell className="font-medium text-primary">{invoice.invoiceNumber}</TableCell>
                      <TableCell>{invoice.customerName}</TableCell>
                      <TableCell>{formatShortDate(invoice.bookingDate, language)}</TableCell>
                      <TableCell className="font-medium">
                        {formatCurrency(invoice.saleAmount, invoice.currency as "AED" | "USD", language)}
                      </TableCell>
                      {user?.role === "manager" && (
                        <TableCell>
                          <span className={`font-medium ${invoice.profit > 0 ? 'text-emerald-600' : invoice.profit < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                            {formatCurrency(invoice.profit, invoice.currency as "AED" | "USD", language)}
                          </span>
                        </TableCell>
                      )}
                      {user?.role === "manager" && (
                        <TableCell>
                          <Badge variant="outline" className="font-normal">{invoice.employeeName}</Badge>
                        </TableCell>
                      )}
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setLocation(`/invoices/${invoice.id}`); }}>
                          <Eye className="w-4 h-4 text-muted-foreground" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={user?.role === "manager" ? 7 : 5} className="h-32 text-center text-muted-foreground">
                      {t("common.noData")}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          
          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-4 border-t border-border">
              <div className="text-sm text-muted-foreground">
                Showing page {data.page} of {data.totalPages}
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  Previous
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setPage(p => Math.min(data.totalPages, p + 1))}
                  disabled={page === data.totalPages}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
