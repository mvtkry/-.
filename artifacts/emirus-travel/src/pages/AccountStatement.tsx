import { useState, useEffect, useCallback } from "react";
import { useRoute, useLocation } from "wouter";
import { useI18n } from "@/lib/i18n";
import { useGetMe } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency, formatShortDate } from "@/lib/formatters";
import {
  ArrowLeft, Plus, Download, Printer, TrendingUp, TrendingDown, Building2, User, Trash2, FileText
} from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { AccountClient } from "./Accounts";

type AccountTransaction = {
  id: number;
  clientId: number;
  amount: number;
  type: "debit" | "credit";
  description: string;
  date: string;
};

type Statement = {
  client: AccountClient;
  transactions: AccountTransaction[];
  totalDebit: number;
  totalCredit: number;
  balance: number;
};

async function apiCall(url: string, opts?: RequestInit) {
  const res = await fetch(url, { credentials: "include", ...opts });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || "Request failed");
  }
  return res.json();
}

export default function AccountStatement() {
  const [, params] = useRoute("/accounts/:id");
  const clientId = Number(params?.id);
  const { language } = useI18n();
  const [, setLocation] = useLocation();
  const { data: user } = useGetMe();
  const { toast } = useToast();
  const isManager = user?.role === "manager";

  const [statement, setStatement] = useState<Statement | null>(null);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [txForm, setTxForm] = useState({ amount: "", type: "debit", description: "", date: new Date().toISOString().substring(0, 10) });
  const [saving, setSaving] = useState(false);

  const fetchStatement = useCallback(() => {
    if (!clientId) return;
    setLoading(true);
    apiCall(`/api/accounts/statement?clientId=${clientId}`)
      .then(setStatement)
      .catch(() => setStatement(null))
      .finally(() => setLoading(false));
  }, [clientId]);

  useEffect(() => { fetchStatement(); }, [fetchStatement]);

  const handleAddTransaction = async () => {
    if (!txForm.amount || !txForm.description || !txForm.date) return;
    setSaving(true);
    try {
      await apiCall(`/api/accounts/clients/${clientId}/transactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...txForm, amount: parseFloat(txForm.amount) }),
      });
      toast({ title: language === "ar" ? "تمت الإضافة" : "Transaction added" });
      setAddOpen(false);
      setTxForm({ amount: "", type: "debit", description: "", date: new Date().toISOString().substring(0, 10) });
      fetchStatement();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleDeleteTransaction = async (txId: number) => {
    try {
      await apiCall(`/api/accounts/clients/${clientId}/transactions/${txId}`, { method: "DELETE" });
      toast({ title: language === "ar" ? "تم الحذف" : "Deleted" });
      fetchStatement();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  const handlePrint = () => {
    const printArea = document.getElementById("statement-print-area");
    if (!printArea) return;
    const orig = document.body.innerHTML;
    document.body.innerHTML = printArea.innerHTML;
    window.print();
    document.body.innerHTML = orig;
    window.location.reload();
  };

  const handleExportPDF = async () => {
    if (!statement) return;
    const { jsPDF } = await import("jspdf");
    const autoTable = (await import("jspdf-autotable")).default;

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const client = statement.client;
    const isRTL = language === "ar";

    // Header
    doc.setFillColor(227, 6, 19);
    doc.rect(0, 0, 210, 30, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text("EMIRUS TRAVEL", 105, 12, { align: "center" });
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text(isRTL ? "كشف حساب" : "Account Statement", 105, 22, { align: "center" });

    // Client info
    doc.setTextColor(43, 43, 43);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(client.name, 14, 42);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 100);
    if (client.phone) doc.text(`${isRTL ? "هاتف" : "Phone"}: ${client.phone}`, 14, 50);
    if (client.email) doc.text(`${isRTL ? "بريد" : "Email"}: ${client.email}`, 14, 56);
    doc.text(`${isRTL ? "تاريخ الكشف" : "Statement Date"}: ${new Date().toLocaleDateString()}`, 14, 62);

    // Summary boxes
    const summaryY = 70;
    const boxW = 55;
    const boxes = [
      { label: isRTL ? "إجمالي مدين" : "Total Debit", value: `AED ${statement.totalDebit.toFixed(2)}`, color: [220, 38, 38] as [number, number, number] },
      { label: isRTL ? "إجمالي دائن" : "Total Credit", value: `AED ${statement.totalCredit.toFixed(2)}`, color: [16, 185, 129] as [number, number, number] },
      { label: isRTL ? "الرصيد النهائي" : "Final Balance", value: `AED ${Math.abs(statement.balance).toFixed(2)}`, color: statement.balance >= 0 ? [16, 185, 129] as [number, number, number] : [220, 38, 38] as [number, number, number] },
    ];
    boxes.forEach((box, i) => {
      const x = 14 + i * (boxW + 5);
      doc.setFillColor(...box.color);
      doc.roundedRect(x, summaryY, boxW, 20, 3, 3, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(8);
      doc.text(box.label, x + boxW / 2, summaryY + 7, { align: "center" });
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text(box.value, x + boxW / 2, summaryY + 15, { align: "center" });
      doc.setFont("helvetica", "normal");
    });

    if (statement.balance < 0) {
      doc.setTextColor(220, 38, 38);
      doc.setFontSize(8);
      doc.text(isRTL ? "(عليه)" : "(Owed)", 14 + 2 * (boxW + 5) + boxW / 2, summaryY + 23, { align: "center" });
    } else if (statement.balance > 0) {
      doc.setTextColor(16, 185, 129);
      doc.setFontSize(8);
      doc.text(isRTL ? "(له)" : "(In Credit)", 14 + 2 * (boxW + 5) + boxW / 2, summaryY + 23, { align: "center" });
    }

    // Transactions table
    doc.setTextColor(43, 43, 43);
    autoTable(doc, {
      startY: summaryY + 28,
      head: [[
        isRTL ? "التاريخ" : "Date",
        isRTL ? "البيان" : "Description",
        isRTL ? "النوع" : "Type",
        isRTL ? "المبلغ" : "Amount",
      ]],
      body: statement.transactions.map(tx => [
        tx.date,
        tx.description,
        tx.type === "debit" ? (isRTL ? "مدين" : "Debit") : (isRTL ? "دائن" : "Credit"),
        `AED ${tx.amount.toFixed(2)}`,
      ]),
      headStyles: { fillColor: [43, 43, 43], textColor: 255, fontStyle: "bold", fontSize: 9 },
      bodyStyles: { fontSize: 9, textColor: [43, 43, 43] },
      alternateRowStyles: { fillColor: [249, 250, 251] },
      columnStyles: {
        2: { cellCallback: (cell: any, opts: any) => {
          if (opts.row.raw[2] === (isRTL ? "مدين" : "Debit")) cell.styles.textColor = [220, 38, 38];
          else cell.styles.textColor = [16, 185, 129];
        }},
        3: { halign: "right" },
      },
      margin: { left: 14, right: 14 },
    });

    // Footer
    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.text("EMIRUS TRAVEL — Accounting System", 105, 285, { align: "center" });
      doc.text(`${i} / ${pageCount}`, 196, 285, { align: "right" });
    }

    doc.save(`statement-${client.name.replace(/\s+/g, "-")}-${new Date().toISOString().substring(0, 10)}.pdf`);
  };

  if (loading) {
    return <div className="flex justify-center p-12"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  }

  if (!statement) {
    return (
      <div className="text-center p-12">
        <p className="text-muted-foreground">{language === "ar" ? "العميل غير موجود" : "Client not found"}</p>
        <Button variant="outline" onClick={() => setLocation("/accounts")} className="mt-4">
          <ArrowLeft className="w-4 h-4 mr-2" />
          {language === "ar" ? "رجوع" : "Back"}
        </Button>
      </div>
    );
  }

  const { client, transactions, totalDebit, totalCredit, balance } = statement;
  const balanceLabel = balance >= 0
    ? (language === "ar" ? "له (دائن)" : "Credit Balance")
    : (language === "ar" ? "عليه (مدين)" : "Debit Balance");
  const balanceColor = balance >= 0 ? "text-emerald-600" : "text-destructive";

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={() => setLocation("/accounts")}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              {client.type === "company" ? <Building2 className="w-5 h-5 text-primary" /> : <User className="w-5 h-5 text-muted-foreground" />}
              <h1 className="text-2xl font-serif font-bold text-foreground">{client.name}</h1>
              <Badge variant="secondary" className={client.type === "company" ? "bg-primary/10 text-primary border-primary/20" : ""}>
                {client.type === "company" ? (language === "ar" ? "شركة" : "Company") : (language === "ar" ? "فرد" : "Customer")}
              </Badge>
            </div>
            {(client.phone || client.email) && (
              <p className="text-sm text-muted-foreground mt-0.5">{[client.phone, client.email].filter(Boolean).join(" · ")}</p>
            )}
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={handlePrint} className="border-border">
            <Printer className="w-4 h-4 mr-2" />
            {language === "ar" ? "طباعة" : "Print"}
          </Button>
          <Button variant="outline" onClick={handleExportPDF} className="border-primary/40 text-primary hover:bg-primary/5">
            <Download className="w-4 h-4 mr-2" />
            {language === "ar" ? "تحميل PDF" : "Export PDF"}
          </Button>
          <Button onClick={() => setAddOpen(true)} className="bg-primary hover:bg-primary/90">
            <Plus className="w-4 h-4 mr-2" />
            {language === "ar" ? "إضافة حركة" : "Add Transaction"}
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-border shadow-sm">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 mb-1">
              <TrendingDown className="w-4 h-4 text-destructive" />
              <p className="text-xs text-muted-foreground">{language === "ar" ? "إجمالي مدين" : "Total Debit"}</p>
            </div>
            <p className="text-xl font-bold text-destructive">{formatCurrency(totalDebit, "AED", language)}</p>
          </CardContent>
        </Card>
        <Card className="border-border shadow-sm">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              <p className="text-xs text-muted-foreground">{language === "ar" ? "إجمالي دائن" : "Total Credit"}</p>
            </div>
            <p className="text-xl font-bold text-emerald-600">{formatCurrency(totalCredit, "AED", language)}</p>
          </CardContent>
        </Card>
        <Card className="border-border shadow-sm col-span-2">
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground mb-1">{language === "ar" ? "الرصيد النهائي" : "Final Balance"}</p>
            <p className={`text-2xl font-bold ${balanceColor}`}>{formatCurrency(Math.abs(balance), "AED", language)}</p>
            <p className={`text-xs font-medium mt-0.5 ${balanceColor}`}>{balanceLabel}</p>
          </CardContent>
        </Card>
      </div>

      {/* Transactions */}
      <Card className="border-border shadow-sm">
        <CardHeader className="bg-secondary/30 pb-4 border-b border-border">
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileText className="w-5 h-5 text-muted-foreground" />
            {language === "ar" ? "كشف الحساب" : "Account Statement"}
            <Badge variant="secondary" className="ml-auto">{transactions.length} {language === "ar" ? "حركة" : "transactions"}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {transactions.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              {language === "ar" ? "لا توجد حركات بعد. أضف أول حركة!" : "No transactions yet. Add the first one!"}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-secondary/20">
                  <TableHead className="font-semibold">{language === "ar" ? "التاريخ" : "Date"}</TableHead>
                  <TableHead className="font-semibold">{language === "ar" ? "البيان" : "Description"}</TableHead>
                  <TableHead className="font-semibold">{language === "ar" ? "النوع" : "Type"}</TableHead>
                  <TableHead className="font-semibold text-right">{language === "ar" ? "المبلغ" : "Amount"}</TableHead>
                  {isManager && <TableHead />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((tx, idx) => {
                  let running = 0;
                  for (let i = 0; i <= idx; i++) {
                    if (transactions[i].type === "credit") running += transactions[i].amount;
                    else running -= transactions[i].amount;
                  }
                  return (
                    <TableRow key={tx.id} className="hover:bg-muted/30">
                      <TableCell className="text-muted-foreground text-sm">{formatShortDate(tx.date, language)}</TableCell>
                      <TableCell className="font-medium">{tx.description}</TableCell>
                      <TableCell>
                        <Badge
                          variant={tx.type === "debit" ? "destructive" : "default"}
                          className={tx.type === "credit" ? "bg-emerald-100 text-emerald-700 border-emerald-200" : ""}
                        >
                          {tx.type === "debit" ? (language === "ar" ? "مدين" : "Debit") : (language === "ar" ? "دائن" : "Credit")}
                        </Badge>
                      </TableCell>
                      <TableCell className={`text-right font-bold ${tx.type === "debit" ? "text-destructive" : "text-emerald-600"}`}>
                        {tx.type === "debit" ? "−" : "+"}{formatCurrency(tx.amount, "AED", language)}
                      </TableCell>
                      {isManager && (
                        <TableCell>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive w-7 h-7">
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>{language === "ar" ? "حذف الحركة" : "Delete Transaction"}</AlertDialogTitle>
                                <AlertDialogDescription>{language === "ar" ? "هل أنت متأكد من حذف هذه الحركة؟" : "Are you sure you want to delete this transaction?"}</AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>{language === "ar" ? "إلغاء" : "Cancel"}</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDeleteTransaction(tx.id)} className="bg-destructive hover:bg-destructive/90">
                                  {language === "ar" ? "حذف" : "Delete"}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add Transaction Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {language === "ar" ? "إضافة حركة حساب" : "Add Transaction"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>{language === "ar" ? "النوع *" : "Type *"}</Label>
                <Select value={txForm.type} onValueChange={v => setTxForm(f => ({ ...f, type: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="debit">
                      <span className="text-destructive font-medium">{language === "ar" ? "مدين (عليه)" : "Debit"}</span>
                    </SelectItem>
                    <SelectItem value="credit">
                      <span className="text-emerald-600 font-medium">{language === "ar" ? "دائن (له)" : "Credit"}</span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{language === "ar" ? "المبلغ (AED) *" : "Amount (AED) *"}</Label>
                <Input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={txForm.amount}
                  onChange={e => setTxForm(f => ({ ...f, amount: e.target.value }))}
                  dir="ltr"
                  placeholder="0.00"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{language === "ar" ? "التاريخ *" : "Date *"}</Label>
              <Input type="date" value={txForm.date} onChange={e => setTxForm(f => ({ ...f, date: e.target.value }))} dir="ltr" />
            </div>
            <div className="space-y-1.5">
              <Label>{language === "ar" ? "البيان *" : "Description *"}</Label>
              <Textarea
                value={txForm.description}
                onChange={e => setTxForm(f => ({ ...f, description: e.target.value }))}
                rows={3}
                placeholder={language === "ar" ? "وصف الحركة..." : "Transaction description..."}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>{language === "ar" ? "إلغاء" : "Cancel"}</Button>
            <Button
              onClick={handleAddTransaction}
              disabled={saving || !txForm.amount || !txForm.description || !txForm.date}
              className="bg-primary hover:bg-primary/90"
            >
              {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" /> : null}
              {language === "ar" ? "إضافة" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hidden Print Area */}
      <div id="statement-print-area" style={{ display: "none" }}>
        <div style={{ fontFamily: "Arial, sans-serif", padding: "20px", direction: language === "ar" ? "rtl" : "ltr" }}>
          <div style={{ textAlign: "center", marginBottom: "24px" }}>
            <h1 style={{ color: "#E30613", fontSize: "24px", margin: 0 }}>EMIRUS TRAVEL</h1>
            <h2 style={{ color: "#2B2B2B", fontSize: "16px", marginTop: "4px" }}>{language === "ar" ? "كشف حساب" : "Account Statement"}</h2>
          </div>
          <div style={{ marginBottom: "20px", borderBottom: "2px solid #E30613", paddingBottom: "12px" }}>
            <h3 style={{ margin: 0, fontSize: "18px" }}>{client.name}</h3>
            {client.phone && <p style={{ margin: "4px 0", color: "#666" }}>{language === "ar" ? "هاتف: " : "Phone: "}{client.phone}</p>}
            {client.email && <p style={{ margin: "4px 0", color: "#666" }}>{language === "ar" ? "بريد: " : "Email: "}{client.email}</p>}
            <p style={{ margin: "4px 0", color: "#666" }}>{language === "ar" ? "تاريخ الكشف: " : "Date: "}{new Date().toLocaleDateString()}</p>
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "24px" }}>
            <thead>
              <tr style={{ backgroundColor: "#2B2B2B", color: "white" }}>
                <th style={{ padding: "10px", textAlign: "left", fontWeight: "bold" }}>{language === "ar" ? "التاريخ" : "Date"}</th>
                <th style={{ padding: "10px", textAlign: "left", fontWeight: "bold" }}>{language === "ar" ? "البيان" : "Description"}</th>
                <th style={{ padding: "10px", textAlign: "center", fontWeight: "bold" }}>{language === "ar" ? "النوع" : "Type"}</th>
                <th style={{ padding: "10px", textAlign: "right", fontWeight: "bold" }}>{language === "ar" ? "المبلغ" : "Amount"}</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((tx, i) => (
                <tr key={tx.id} style={{ backgroundColor: i % 2 === 0 ? "#F9FAFB" : "white" }}>
                  <td style={{ padding: "8px 10px", borderBottom: "1px solid #E5E7EB" }}>{tx.date}</td>
                  <td style={{ padding: "8px 10px", borderBottom: "1px solid #E5E7EB" }}>{tx.description}</td>
                  <td style={{ padding: "8px 10px", borderBottom: "1px solid #E5E7EB", textAlign: "center", color: tx.type === "debit" ? "#DC2626" : "#059669" }}>
                    {tx.type === "debit" ? (language === "ar" ? "مدين" : "Debit") : (language === "ar" ? "دائن" : "Credit")}
                  </td>
                  <td style={{ padding: "8px 10px", borderBottom: "1px solid #E5E7EB", textAlign: "right", fontWeight: "600", color: tx.type === "debit" ? "#DC2626" : "#059669" }}>
                    AED {tx.amount.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ backgroundColor: "#F9FAFB", padding: "16px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
              <span style={{ color: "#DC2626", fontWeight: "600" }}>{language === "ar" ? "إجمالي مدين:" : "Total Debit:"}</span>
              <span style={{ color: "#DC2626", fontWeight: "700" }}>AED {totalDebit.toFixed(2)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
              <span style={{ color: "#059669", fontWeight: "600" }}>{language === "ar" ? "إجمالي دائن:" : "Total Credit:"}</span>
              <span style={{ color: "#059669", fontWeight: "700" }}>AED {totalCredit.toFixed(2)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", borderTop: "2px solid #E5E7EB", paddingTop: "8px", marginTop: "8px" }}>
              <span style={{ fontWeight: "700", fontSize: "16px" }}>{language === "ar" ? "الرصيد النهائي:" : "Final Balance:"}</span>
              <span style={{ fontWeight: "800", fontSize: "16px", color: balance >= 0 ? "#059669" : "#DC2626" }}>
                AED {Math.abs(balance).toFixed(2)} {balance >= 0 ? (language === "ar" ? "(له)" : "(Credit)") : (language === "ar" ? "(عليه)" : "(Debit)")}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
