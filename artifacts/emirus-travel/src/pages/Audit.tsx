import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useI18n } from "@/lib/i18n";
import { useGetAuditLogs, useGetMe } from "@workspace/api-client-react";
import { formatShortDate, formatFullTimestamp } from "@/lib/formatters";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function AuditLog() {
  const { t, language } = useI18n();
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState("all");
  const [selectedLog, setSelectedLog] = useState<any>(null);
  const { data: user } = useGetMe({ query: { staleTime: 5 * 60 * 1000 } });
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (user && user.role !== "manager") {
      setLocation("/invoices");
    }
  }, [user, setLocation]);

  const { data, isLoading } = useGetAuditLogs(
    { 
      page, 
      limit: 15,
      action: actionFilter !== "all" ? actionFilter : undefined
    }, 
    { query: { queryKey: ["audit", page, actionFilter] } }
  );

  const getActionColor = (action: string) => {
    switch (action.toUpperCase()) {
      case 'CREATE': return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'UPDATE': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'DELETE': return 'bg-destructive/10 text-destructive border-destructive/20';
      case 'LOGIN': return 'bg-purple-100 text-purple-800 border-purple-200';
      default: return 'bg-muted text-muted-foreground border-border';
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">{t("audit.title")}</h1>
          <p className="text-muted-foreground mt-1">System activity and security logs</p>
        </div>
      </div>

      <Card className="border-border shadow-sm">
        <CardHeader className="bg-secondary/30 pb-4 border-b border-border">
          <div className="w-full sm:w-48">
            <Select value={actionFilter} onValueChange={(v) => { setActionFilter(v); setPage(1); }}>
              <SelectTrigger className="bg-background">
                <SelectValue placeholder="Filter by action" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("common.all")} Actions</SelectItem>
                <SelectItem value="CREATE">Create</SelectItem>
                <SelectItem value="UPDATE">Update</SelectItem>
                <SelectItem value="DELETE">Delete</SelectItem>
                <SelectItem value="LOGIN">Login</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead className="w-48">{t("audit.date")}</TableHead>
                <TableHead>{t("audit.user")}</TableHead>
                <TableHead>{t("audit.action")}</TableHead>
                <TableHead>{t("audit.entity")}</TableHead>
                <TableHead>{t("audit.ipAddress")}</TableHead>
                <TableHead className="text-right"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 6 }).map((_, j) => (
                      <TableCell key={j}><div className="h-5 bg-muted animate-pulse rounded"></div></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : data?.logs && data.logs.length > 0 ? (
                data.logs.map((log) => (
                  <TableRow key={log.id} className="hover:bg-muted/50 cursor-pointer" onClick={() => setSelectedLog(log)}>
                    <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                      {formatShortDate(log.createdAt, language)}
                    </TableCell>
                    <TableCell className="font-medium">{log.userFullName}</TableCell>
                    <TableCell>
                      <Badge className={`font-mono text-[10px] uppercase ${getActionColor(log.action)}`} variant="outline">
                        {log.action}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      <span className="capitalize">{log.entityType.toLowerCase()}</span>
                      {log.entityId && <span className="text-muted-foreground ml-1">#{log.entityId}</span>}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{log.ipAddress || "-"}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" className="h-8 text-xs">Details</Button>
                    </TableCell>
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

      <Dialog open={!!selectedLog} onOpenChange={(open) => !open && setSelectedLog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg">Audit Log Details</DialogTitle>
          </DialogHeader>
          {selectedLog && (() => {
            const d = new Date(selectedLog.createdAt);
            const dateStr = new Intl.DateTimeFormat(language === "ar" ? "ar-EG" : "en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" }).format(d);
            const hh = String(d.getHours()).padStart(2, "0");
            const mm = String(d.getMinutes()).padStart(2, "0");
            const ss = String(d.getSeconds()).padStart(2, "0");
            const ampm = d.getHours() >= 12 ? "PM" : "AM";
            const hh12 = String(d.getHours() % 12 || 12).padStart(2, "0");
            return (
              <div className="space-y-4 pt-2">
                {/* Timestamp Banner */}
                <div className="bg-primary/5 border border-primary/15 rounded-xl p-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-widest text-primary/70 mb-1">Timestamp</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-foreground">{dateStr}</span>
                  </div>
                  <div className="flex items-center gap-2" dir="ltr">
                    {[
                      { label: "HH", value: hh12 },
                      { label: "MM", value: mm },
                      { label: "SS", value: ss },
                    ].map((unit, i) => (
                      <div key={i} className="flex items-center gap-1">
                        {i > 0 && <span className="text-primary font-bold text-lg">:</span>}
                        <div className="flex flex-col items-center bg-white border border-primary/20 rounded-lg px-3 py-1.5 shadow-sm min-w-[48px]">
                          <span className="text-xl font-bold font-mono text-foreground leading-none">{unit.value}</span>
                          <span className="text-[9px] font-semibold text-muted-foreground tracking-widest uppercase mt-0.5">{unit.label}</span>
                        </div>
                      </div>
                    ))}
                    <div className="flex flex-col items-center bg-primary text-primary-foreground rounded-lg px-2.5 py-1.5 shadow-sm">
                      <span className="text-sm font-bold leading-none">{ampm}</span>
                    </div>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-2 gap-3 pb-4 border-b border-border text-sm">
                  <div className="space-y-0.5">
                    <p className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">User</p>
                    <p className="font-semibold">{selectedLog.userFullName}</p>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">Action</p>
                    <Badge className={`font-mono text-[10px] uppercase ${getActionColor(selectedLog.action)}`} variant="outline">
                      {selectedLog.action}
                    </Badge>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">Entity</p>
                    <p className="font-medium capitalize">{selectedLog.entityType}{selectedLog.entityId ? ` #${selectedLog.entityId}` : ''}</p>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-[11px] text-muted-foreground uppercase tracking-wide font-medium">IP Address</p>
                    <p className="font-mono text-sm">{selectedLog.ipAddress || "—"}</p>
                  </div>
                </div>

                {(selectedLog.beforeValue || selectedLog.afterValue) && (
                  <div className="space-y-3">
                    {selectedLog.beforeValue && (
                      <div>
                        <h4 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-2">Previous State</h4>
                        <pre className="bg-muted p-3 rounded-lg text-xs overflow-auto max-h-40 border border-border/50" dir="ltr">
                          {selectedLog.beforeValue}
                        </pre>
                      </div>
                    )}
                    {selectedLog.afterValue && (
                      <div>
                        <h4 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-2">New State</h4>
                        <pre className="bg-muted p-3 rounded-lg text-xs overflow-auto max-h-40 border border-border/50" dir="ltr">
                          {selectedLog.afterValue}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
