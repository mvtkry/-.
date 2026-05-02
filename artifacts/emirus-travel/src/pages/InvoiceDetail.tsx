import { useRef, useState, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { useI18n } from "@/lib/i18n";
import { useGetInvoice, useDeleteInvoice, useGetMe, useUpdateInvoice } from "@workspace/api-client-react";
import { PAYMENT_METHODS } from "./InvoiceNew";
import { formatCurrency, formatDate, formatShortDate } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Printer, Trash2, Plane, User, Building2, Pencil } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function InvoiceDetail() {
  const [, params] = useRoute("/invoices/:id");
  const id = Number(params?.id);
  const { t, language, dir } = useI18n();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const { data: user } = useGetMe();
  const { data: invoice, isLoading, refetch } = useGetInvoice(id, { query: { enabled: !!id, queryKey: ["invoice", id] } });
  const deleteMutation = useDeleteInvoice();
  const updateMutation = useUpdateInvoice();

  const printRef = useRef<HTMLDivElement>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [suppliers, setSuppliers] = useState<{ id: number; name: string }[]>([]);
  const [editForm, setEditForm] = useState({
    customerName: "",
    customerPhone: "",
    ticketNumber: "",
    bookingNumber: "",
    saleAmount: "",
    cost: "",
    currency: "AED",
    bookingDate: "",
    notes: "",
    supplierId: "none",
    paymentMethod: "",
    remainingAmount: "",
  });

  useEffect(() => {
    if (invoice && editOpen) {
      setEditForm({
        customerName: invoice.customerName || "",
        customerPhone: invoice.customerPhone || "",
        ticketNumber: (invoice as any).ticketNumber || "",
        bookingNumber: (invoice as any).bookingNumber || "",
        saleAmount: String(invoice.saleAmount || ""),
        cost: String(invoice.cost || ""),
        currency: invoice.currency || "AED",
        bookingDate: (invoice as any).bookingDate ? String((invoice as any).bookingDate).substring(0, 10) : "",
        notes: (invoice as any).notes || "",
        supplierId: String((invoice as any).supplierId || "none"),
        paymentMethod: (invoice as any).paymentMethod || "",
        remainingAmount: String((invoice as any).remainingAmount ?? 0),
      });
    }
  }, [invoice, editOpen]);

  useEffect(() => {
    fetch("/api/suppliers", { credentials: "include" })
      .then(r => r.ok ? r.json() : { suppliers: [] })
      .then(data => setSuppliers(Array.isArray(data) ? data : (data.suppliers ?? [])))
      .catch(() => {});
  }, []);

  if (isLoading) {
    return <div className="flex justify-center p-12"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div></div>;
  }

  if (!invoice) {
    return <div className="p-12 text-center text-muted-foreground">Invoice not found</div>;
  }

  const isManager = user?.role === "manager";
  const currency = invoice.currency as "AED" | "USD";

  const handleEditSubmit = () => {
    const payload: any = {
      customerName: editForm.customerName,
      customerPhone: editForm.customerPhone || undefined,
      ticketNumber: editForm.ticketNumber || undefined,
      bookingNumber: editForm.bookingNumber || undefined,
      currency: editForm.currency,
      bookingDate: editForm.bookingDate,
      notes: editForm.notes || undefined,
      saleAmount: parseFloat(editForm.saleAmount),
      cost: parseFloat(editForm.cost),
      paymentMethod: editForm.paymentMethod || null,
      remainingAmount: parseFloat(editForm.remainingAmount) || 0,
    };
    if (editForm.supplierId && editForm.supplierId !== "none") {
      payload.supplierId = parseInt(editForm.supplierId);
    }

    updateMutation.mutate({ id, data: payload }, {
      onSuccess: () => {
        toast({ title: t("common.success"), description: language === "ar" ? "تم تحديث الفاتورة بنجاح" : "Invoice updated successfully" });
        setEditOpen(false);
        refetch();
      },
      onError: (err: any) => {
        const msg = err?.data?.message || err?.message || "Failed to update invoice";
        toast({ title: t("common.error"), description: msg, variant: "destructive" });
      }
    });
  };

  const handlePrint = (mode: 'internal' | 'customer' | 'company') => {
    const printContent = document.getElementById(`print-area-${mode}`);
    if (printContent) {
      const originalContents = document.body.innerHTML;
      document.body.innerHTML = printContent.innerHTML;
      window.print();
      document.body.innerHTML = originalContents;
      window.location.reload(); // Quick fix to restore react bindings after innerHTML manipulation
    }
  };

  const handleDelete = () => {
    deleteMutation.mutate({ id }, {
      onSuccess: () => {
        toast({ title: t("common.success"), description: "Invoice deleted" });
        setLocation("/invoices");
      }
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={() => setLocation("/invoices")}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-serif font-bold text-foreground">
              {t("invoices.invoiceNumber")} {invoice.invoiceNumber}
            </h1>
            <p className="text-muted-foreground">{formatDate(invoice.createdAt, language)}</p>
          </div>
        </div>
        
        <div className="flex gap-2 w-full sm:w-auto flex-wrap">
          {isManager && (
            <Button variant="outline" onClick={() => setEditOpen(true)} className="flex-1 sm:flex-none border-primary/40 text-primary hover:bg-primary/5">
              <Pencil className="w-4 h-4 mr-2" />
              {language === "ar" ? "تعديل" : "Edit"}
            </Button>
          )}
          {isManager && (
            <Button variant="outline" onClick={() => handlePrint('internal')} className="flex-1 sm:flex-none border-border">
              <Printer className="w-4 h-4 mr-2" />
              {t("invoices.printInternal")}
            </Button>
          )}
          <Button variant="outline" onClick={() => handlePrint('company')} className="flex-1 sm:flex-none border-border">
            <Building2 className="w-4 h-4 mr-2" />
            {t("invoices.printCompany")}
          </Button>
          <Button variant="default" onClick={() => handlePrint('customer')} className="flex-1 sm:flex-none bg-primary hover:bg-primary/90">
            <Printer className="w-4 h-4 mr-2" />
            {t("invoices.printCustomer")}
          </Button>
          
          {isManager && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="icon">
                  <Trash2 className="w-4 h-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                  <AlertDialogDescription>
                    {t("invoices.deleteConfirm")} This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
                    {t("common.delete")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <Card className="border-border shadow-sm">
            <CardHeader className="bg-secondary/30 pb-4 border-b border-border">
              <CardTitle className="text-lg flex items-center gap-2">
                <User className="w-5 h-5 text-muted-foreground" />
                {t("invoices.customerName")}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid grid-cols-2 gap-y-6 gap-x-4">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">{t("invoices.customerName")}</p>
                  <p className="font-semibold text-lg">{invoice.customerName}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">{t("invoices.customerPhone")}</p>
                  <p className="font-medium">{invoice.customerPhone || "-"}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">{t("invoices.employee")}</p>
                  <p className="font-medium">{invoice.employeeName}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">{t("invoices.bookingDate")}</p>
                  <p className="font-medium">{formatShortDate(invoice.bookingDate, language)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border shadow-sm">
            <CardHeader className="bg-secondary/30 pb-4 border-b border-border">
              <CardTitle className="text-lg flex items-center gap-2">
                <Plane className="w-5 h-5 text-muted-foreground" />
                Booking Information
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="grid grid-cols-2 gap-y-6 gap-x-4">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">{t("invoices.ticketNumber")}</p>
                  <p className="font-medium">{invoice.ticketNumber || "-"}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">{t("invoices.bookingNumber")}</p>
                  <p className="font-medium">{invoice.bookingNumber || "-"}</p>
                </div>
                {(invoice as any).supplierName && (
                  <div className="col-span-2">
                    <p className="text-sm text-muted-foreground mb-1">Supplier</p>
                    <p className="font-medium">{(invoice as any).supplierName}</p>
                  </div>
                )}
                {invoice.notes && (
                  <div className="col-span-2">
                    <p className="text-sm text-muted-foreground mb-1">{t("invoices.notes")}</p>
                    <p className="font-medium text-sm bg-muted/30 p-3 rounded-md border border-border/50">{invoice.notes}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-1 space-y-6">
          <Card className="border-border shadow-sm">
            <CardHeader className="bg-primary text-primary-foreground pb-4 rounded-t-lg">
              <CardTitle className="text-lg">{t("invoices.summary")}</CardTitle>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-border">
                <span className="text-muted-foreground">{t("invoices.saleAmount")}</span>
                <span className="font-bold text-lg">{formatCurrency(invoice.saleAmount, currency, language)}</span>
              </div>

              {isManager && (
                <>
                  <div className="flex justify-between items-center text-sm pb-3 border-b border-border">
                    <span className="text-muted-foreground">{t("invoices.cost")}</span>
                    <span className="font-medium">{formatCurrency(invoice.cost, currency, language)}</span>
                  </div>
                  <div className="flex justify-between items-center bg-secondary/50 p-3 rounded-lg border border-border mt-4">
                    <span className="font-bold">{t("invoices.profit")}</span>
                    <span className={`font-bold text-lg ${invoice.profit > 0 ? 'text-emerald-600' : 'text-destructive'}`}>
                      {formatCurrency(invoice.profit, currency, language)}
                    </span>
                  </div>
                </>
              )}

              {(invoice as any).remainingAmount > 0 && (
                <div className="flex justify-between items-center text-sm pt-2 border-t border-border mt-2">
                  <span className="text-amber-600 font-medium">{t("invoices.remainingAmount")}</span>
                  <span className="font-bold text-amber-600">{formatCurrency((invoice as any).remainingAmount, currency, language)}</span>
                </div>
              )}

              {(invoice as any).paymentMethod && (
                <div className="flex justify-between items-center text-sm pt-2">
                  <span className="text-muted-foreground">{t("invoices.paymentMethod")}</span>
                  <span className="font-medium">
                    {PAYMENT_METHODS.find(pm => pm.value === (invoice as any).paymentMethod)?.[language === "ar" ? "ar" : "en"] ?? (invoice as any).paymentMethod}
                  </span>
                </div>
              )}

              {invoice.qrCode && (
                <div className="mt-6 flex flex-col items-center justify-center p-4 bg-white rounded-lg border border-border">
                  <p className="text-xs text-muted-foreground mb-2">{t("invoices.qrCode")}</p>
                  <QRCodeSVG value={invoice.qrCode} size={120} level="M" includeMargin={true} />
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Edit Invoice Dialog */}
      {isManager && (
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="font-serif text-xl">
                {language === "ar" ? "تعديل الفاتورة" : "Edit Invoice"} — {invoice.invoiceNumber}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-5 py-2">
              {/* Customer Info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>{t("invoices.customerName")} *</Label>
                  <Input
                    value={editForm.customerName}
                    onChange={e => setEditForm(f => ({ ...f, customerName: e.target.value }))}
                    placeholder={t("invoices.customerName")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("invoices.customerPhone")}</Label>
                  <Input
                    value={editForm.customerPhone}
                    onChange={e => setEditForm(f => ({ ...f, customerPhone: e.target.value }))}
                    placeholder="+971 50 000 0000"
                    dir="ltr"
                  />
                </div>
              </div>

              {/* Booking Info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>{t("invoices.ticketNumber")}</Label>
                  <Input
                    value={editForm.ticketNumber}
                    onChange={e => setEditForm(f => ({ ...f, ticketNumber: e.target.value }))}
                    dir="ltr"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("invoices.bookingNumber")}</Label>
                  <Input
                    value={editForm.bookingNumber}
                    onChange={e => setEditForm(f => ({ ...f, bookingNumber: e.target.value }))}
                    dir="ltr"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>{t("invoices.bookingDate")} *</Label>
                  <Input
                    type="date"
                    value={editForm.bookingDate}
                    onChange={e => setEditForm(f => ({ ...f, bookingDate: e.target.value }))}
                    dir="ltr"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{language === "ar" ? "المورد" : "Supplier"}</Label>
                  <Select value={editForm.supplierId} onValueChange={v => setEditForm(f => ({ ...f, supplierId: v }))}>
                    <SelectTrigger>
                      <SelectValue placeholder={language === "ar" ? "اختر المورد" : "Select supplier"} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{language === "ar" ? "بدون مورد" : "No supplier"}</SelectItem>
                      {suppliers.map(s => (
                        <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Financial */}
              <div className="border border-primary/20 rounded-lg p-4 bg-primary/5 space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-primary/70">
                  {language === "ar" ? "المعلومات المالية" : "Financial Information"}
                </p>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label>{t("invoices.saleAmount")} *</Label>
                    <Input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={editForm.saleAmount}
                      onChange={e => setEditForm(f => ({ ...f, saleAmount: e.target.value }))}
                      dir="ltr"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t("invoices.cost")}</Label>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={editForm.cost}
                      onChange={e => setEditForm(f => ({ ...f, cost: e.target.value }))}
                      dir="ltr"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{language === "ar" ? "الربح" : "Profit"}</Label>
                    <div className={`h-10 flex items-center px-3 rounded-md border bg-background text-sm font-bold ${(parseFloat(editForm.saleAmount) - parseFloat(editForm.cost)) >= 0 ? 'text-emerald-600' : 'text-destructive'}`}>
                      {!isNaN(parseFloat(editForm.saleAmount) - parseFloat(editForm.cost))
                        ? formatCurrency(parseFloat(editForm.saleAmount) - parseFloat(editForm.cost), editForm.currency as "AED" | "USD", language)
                        : "—"}
                    </div>
                  </div>
                </div>
                <div className="space-y-1.5 w-40">
                  <Label>{language === "ar" ? "العملة" : "Currency"}</Label>
                  <Select value={editForm.currency} onValueChange={v => setEditForm(f => ({ ...f, currency: v }))}>
                    <SelectTrigger dir="ltr">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="AED">AED — درهم</SelectItem>
                      <SelectItem value="USD">USD — دولار</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Payment & Remaining */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>{t("invoices.paymentMethod")}</Label>
                  <Select value={editForm.paymentMethod} onValueChange={v => setEditForm(f => ({ ...f, paymentMethod: v }))}>
                    <SelectTrigger>
                      <SelectValue placeholder={language === "ar" ? "اختر طريقة الدفع" : "Select payment method"} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{language === "ar" ? "بدون" : "None"}</SelectItem>
                      {PAYMENT_METHODS.map(pm => (
                        <SelectItem key={pm.value} value={pm.value}>
                          {language === "ar" ? pm.ar : pm.en}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>{t("invoices.remainingAmount")}</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={editForm.remainingAmount}
                    onChange={e => setEditForm(f => ({ ...f, remainingAmount: e.target.value }))}
                    dir="ltr"
                    placeholder="0.00"
                  />
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <Label>{t("invoices.notes")}</Label>
                <Textarea
                  value={editForm.notes}
                  onChange={e => setEditForm(f => ({ ...f, notes: e.target.value }))}
                  rows={3}
                  placeholder={language === "ar" ? "ملاحظات اختيارية..." : "Optional notes..."}
                />
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setEditOpen(false)} disabled={updateMutation.isPending}>
                {t("common.cancel")}
              </Button>
              <Button
                onClick={handleEditSubmit}
                disabled={updateMutation.isPending || !editForm.customerName || !editForm.saleAmount || !editForm.bookingDate}
                className="bg-primary hover:bg-primary/90"
              >
                {updateMutation.isPending ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                ) : null}
                {language === "ar" ? "حفظ التعديلات" : "Save Changes"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Hidden Print Templates */}
      <div className="hidden">
        {/* Customer Print View */}
        <div id="print-area-customer" className="print-container" dir={dir}>
          <style dangerouslySetInnerHTML={{__html: `
            @media print {
              @page { margin: 20mm; }
              body { font-family: sans-serif; color: #000; }
              .print-container { width: 100%; max-width: 800px; margin: 0 auto; }
              .header { display: flex; justify-content: space-between; border-bottom: 2px solid #E30613; padding-bottom: 20px; margin-bottom: 30px; }
              .brand { color: #E30613; font-size: 32px; font-weight: bold; font-family: serif; }
              .brand-sub { color: #2B2B2B; font-family: sans-serif; }
              .title { font-size: 24px; color: #2B2B2B; margin-bottom: 5px; }
              .grid-2 { display: flex; justify-content: space-between; margin-bottom: 30px; }
              .col { width: 48%; }
              .label { font-size: 12px; color: #666; text-transform: uppercase; margin-bottom: 4px; }
              .val { font-size: 16px; font-weight: bold; margin-bottom: 15px; border-bottom: 1px solid #eee; padding-bottom: 5px; }
              .totals { margin-top: 40px; border: 1px solid #ddd; border-radius: 8px; overflow: hidden; page-break-inside: avoid; }
              .total-row { display: flex; justify-content: space-between; padding: 12px 20px; border-bottom: 1px solid #eee; }
              .total-row.grand { background: #f9f9f9; font-weight: bold; font-size: 18px; border-bottom: none; }
              .footer { margin-top: 50px; text-align: center; font-size: 12px; color: #888; border-top: 1px solid #eee; padding-top: 20px; }
              .qr-box { margin-top: 30px; text-align: right; }
            }
          `}} />
          <div className="header">
            <div>
              <div className="brand">EMIRUS <span className="brand-sub">TRAVEL</span></div>
              <div style={{fontSize: '12px', color: '#666', marginTop: '5px'}}>Premium Corporate Travel</div>
            </div>
            <div style={{textAlign: dir === 'rtl' ? 'left' : 'right'}}>
              <div className="title">TAX INVOICE</div>
              <div style={{fontSize: '14px', color: '#666'}}>#{invoice.invoiceNumber}</div>
              <div style={{fontSize: '14px', color: '#666'}}>Date: {formatShortDate(invoice.createdAt, language)}</div>
            </div>
          </div>

          <div className="grid-2">
            <div className="col">
              <div className="label">Billed To</div>
              <div className="val">{invoice.customerName}</div>
              <div className="label">Phone</div>
              <div className="val">{invoice.customerPhone || "-"}</div>
            </div>
            <div className="col">
              <div className="label">Booking Ref</div>
              <div className="val">{invoice.bookingNumber || "-"}</div>
              <div className="label">Ticket Number</div>
              <div className="val">{invoice.ticketNumber || "-"}</div>
              <div className="label">Booking Date</div>
              <div className="val">{formatShortDate(invoice.bookingDate, language)}</div>
            </div>
          </div>

          {invoice.notes && (
            <div style={{marginBottom: '30px'}}>
              <div className="label">Notes</div>
              <div style={{padding: '10px', backgroundColor: '#f9f9f9', border: '1px solid #eee', fontSize: '14px'}}>
                {invoice.notes}
              </div>
            </div>
          )}

          <div className="totals">
            <div className="total-row grand">
              <span>Total Payable</span>
              <span>{formatCurrency(invoice.saleAmount, currency, language)}</span>
            </div>
          </div>

          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '40px'}}>
            <div style={{width: '200px', borderTop: '1px solid #000', paddingTop: '10px', textAlign: 'center'}}>
              Authorized Signature
            </div>
            {invoice.qrCode && (
              <div className="qr-box">
                <QRCodeSVG value={invoice.qrCode} size={100} level="M" />
              </div>
            )}
          </div>

          <div className="footer">
            Thank you for choosing Emirus Travel. For any inquiries, please contact our support team.
          </div>
        </div>

        {/* Company Print View */}
        <div id="print-area-company" className="print-container" dir={dir}>
          <style dangerouslySetInnerHTML={{__html: `
            @media print {
              @page { size: A4; margin: 15mm; }
              * { box-sizing: border-box; }
              body { font-family: 'Segoe UI', Tahoma, Geneva, sans-serif; color: #000; margin: 0; }
              .print-container { width: 100%; max-width: 210mm; margin: 0 auto; }
              .company-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #E30613; padding-bottom: 16px; margin-bottom: 24px; }
              .brand-name { font-size: 30px; font-weight: 900; color: #E30613; font-family: serif; letter-spacing: 1px; }
              .brand-sub { color: #2B2B2B; font-weight: 400; }
              .brand-tagline { font-size: 10px; color: #888; margin-top: 2px; letter-spacing: 2px; text-transform: uppercase; }
              .company-copy-badge { display: inline-block; background: #E30613; color: #fff; font-size: 9px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; padding: 3px 10px; border-radius: 3px; margin-bottom: 6px; }
              .invoice-header-right { text-align: right; }
              .invoice-title { font-size: 18px; font-weight: 700; color: #2B2B2B; text-transform: uppercase; letter-spacing: 1px; }
              .invoice-num { font-size: 13px; color: #E30613; font-weight: 700; margin-top: 4px; }
              .invoice-date { font-size: 11px; color: #666; margin-top: 2px; }
              .section-title { font-size: 10px; font-weight: 700; color: #E30613; text-transform: uppercase; letter-spacing: 2px; border-bottom: 1px solid #E30613; padding-bottom: 4px; margin-bottom: 12px; margin-top: 20px; }
              .info-grid { display: flex; gap: 0; margin-bottom: 20px; }
              .info-box { flex: 1; padding: 12px 16px; border: 1px solid #e0e0e0; }
              .info-box:not(:last-child) { border-right: none; }
              .info-box:first-child { border-radius: 4px 0 0 4px; }
              .info-box:last-child { border-radius: 0 4px 4px 0; }
              .info-label { font-size: 9px; text-transform: uppercase; letter-spacing: 1.5px; color: #888; margin-bottom: 4px; }
              .info-value { font-size: 13px; font-weight: 600; color: #222; }
              .booking-table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 20px; }
              .booking-table th { background: #f5f5f5; padding: 8px 12px; text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #555; border: 1px solid #e0e0e0; }
              .booking-table td { padding: 10px 12px; border: 1px solid #e0e0e0; vertical-align: top; }
              .booking-table tr:nth-child(even) td { background: #fafafa; }
              .financial-box { border: 2px solid #E30613; border-radius: 6px; overflow: hidden; margin-top: 24px; page-break-inside: avoid; }
              .financial-row { display: flex; justify-content: space-between; padding: 10px 20px; border-bottom: 1px solid #eee; font-size: 13px; }
              .financial-row.total { background: #E30613; color: #fff; font-weight: 700; font-size: 16px; border-bottom: none; }
              .notes-box { border: 1px solid #e0e0e0; border-left: 3px solid #C5A059; border-radius: 4px; padding: 10px 14px; margin-top: 16px; font-size: 12px; background: #fffef8; }
              .signature-row { display: flex; justify-content: space-between; margin-top: 40px; gap: 20px; }
              .sig-block { flex: 1; text-align: center; }
              .sig-line { border-top: 1px solid #000; margin-top: 30px; padding-top: 6px; font-size: 10px; color: #555; }
              .stamp-circle { width: 70px; height: 70px; border: 2px dashed #ccc; border-radius: 50%; margin: 0 auto; display: flex; align-items: center; justify-content: center; font-size: 9px; color: #ccc; text-align: center; line-height: 1.2; }
              .print-footer { margin-top: 30px; border-top: 1px solid #eee; padding-top: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
              .footer-text { font-size: 9px; color: #aaa; }
              .footer-confidential { font-size: 9px; color: #C5A059; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; }
            }
          `}} />

          {/* Company Header */}
          <div className="company-header">
            <div>
              <div className="brand-name">EMIRUS <span className="brand-sub">TRAVEL</span></div>
              <div className="brand-tagline">Premium Corporate Travel Services</div>
            </div>
            <div className="invoice-header-right">
              <div className="company-copy-badge">COMPANY COPY</div>
              <div className="invoice-title">Travel Invoice</div>
              <div className="invoice-num">#{invoice.invoiceNumber}</div>
              <div className="invoice-date">Created: {formatShortDate(invoice.createdAt, language)}</div>
            </div>
          </div>

          {/* Customer & Agent Info */}
          <div className="section-title">Client Information</div>
          <div className="info-grid">
            <div className="info-box">
              <div className="info-label">Customer Name</div>
              <div className="info-value">{invoice.customerName}</div>
            </div>
            <div className="info-box">
              <div className="info-label">Phone Number</div>
              <div className="info-value">{invoice.customerPhone || "—"}</div>
            </div>
            <div className="info-box">
              <div className="info-label">Sales Agent</div>
              <div className="info-value">{invoice.employeeName}</div>
            </div>
          </div>

          {/* Booking Details Table */}
          <div className="section-title">Booking Details</div>
          <table className="booking-table">
            <thead>
              <tr>
                <th>Field</th>
                <th>Details</th>
                <th>Field</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{fontWeight: 600}}>Invoice Number</td>
                <td>{invoice.invoiceNumber}</td>
                <td style={{fontWeight: 600}}>Booking Date</td>
                <td>{formatShortDate(invoice.bookingDate, language)}</td>
              </tr>
              <tr>
                <td style={{fontWeight: 600}}>Ticket Number</td>
                <td>{invoice.ticketNumber || "—"}</td>
                <td style={{fontWeight: 600}}>Booking Reference</td>
                <td>{invoice.bookingNumber || "—"}</td>
              </tr>
              <tr>
                <td style={{fontWeight: 600}}>Supplier</td>
                <td>{(invoice as any).supplierName || "—"}</td>
                <td style={{fontWeight: 600}}>Invoice Date</td>
                <td>{formatDate(invoice.createdAt, language)}</td>
              </tr>
              <tr>
                <td style={{fontWeight: 600}}>Currency</td>
                <td>{currency}</td>
                <td style={{fontWeight: 600}}>Status</td>
                <td style={{color: '#059669', fontWeight: 700}}>Confirmed</td>
              </tr>
            </tbody>
          </table>

          {/* Notes */}
          {invoice.notes && (
            <>
              <div className="section-title">Notes & Remarks</div>
              <div className="notes-box">{invoice.notes}</div>
            </>
          )}

          {/* Financial Summary */}
          <div className="section-title">Financial Summary</div>
          <div className="financial-box">
            <div className="financial-row">
              <span>Service Description</span>
              <span>Travel Services — {invoice.customerName}</span>
            </div>
            <div className="financial-row total">
              <span>Total Amount Payable</span>
              <span>{formatCurrency(invoice.saleAmount, currency, language)}</span>
            </div>
          </div>

          {/* QR + Signatures */}
          <div className="signature-row">
            <div className="sig-block">
              <div className="stamp-circle">Company<br/>Stamp</div>
              <div className="sig-line">Authorized Signature</div>
            </div>
            <div className="sig-block">
              <div className="sig-line">Sales Agent — {invoice.employeeName}</div>
            </div>
            <div className="sig-block">
              <div className="sig-line">Customer Acknowledgment</div>
            </div>
            {invoice.qrCode && (
              <div className="sig-block" style={{maxWidth: '90px'}}>
                <QRCodeSVG value={invoice.qrCode} size={80} level="M" />
                <div className="sig-line">QR Verification</div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="print-footer">
            <div className="footer-text">
              Emirus Travel — Premium Corporate Travel Services<br />
              Document generated on {formatDate(new Date().toISOString(), language)}
            </div>
            <div className="footer-confidential">Company Record · Do Not Distribute</div>
          </div>
        </div>

        {/* Internal Print View */}
        {isManager && (
          <div id="print-area-internal" className="print-container" dir={dir}>
            <style dangerouslySetInnerHTML={{__html: `
              @media print {
                @page { margin: 20mm; }
                body { font-family: sans-serif; color: #000; }
                .print-container { width: 100%; max-width: 800px; margin: 0 auto; }
                .header { display: flex; justify-content: space-between; border-bottom: 2px solid #E30613; padding-bottom: 20px; margin-bottom: 30px; }
                .brand { color: #E30613; font-size: 32px; font-weight: bold; font-family: serif; }
                .brand-sub { color: #2B2B2B; font-family: sans-serif; }
                .title { font-size: 24px; color: #E30613; margin-bottom: 5px; font-weight: bold;}
                .grid-2 { display: flex; justify-content: space-between; margin-bottom: 30px; }
                .col { width: 48%; }
                .label { font-size: 12px; color: #666; text-transform: uppercase; margin-bottom: 4px; }
                .val { font-size: 16px; font-weight: bold; margin-bottom: 15px; border-bottom: 1px solid #eee; padding-bottom: 5px; }
                .totals { margin-top: 40px; border: 1px solid #ddd; border-radius: 8px; overflow: hidden; page-break-inside: avoid; }
                .total-row { display: flex; justify-content: space-between; padding: 12px 20px; border-bottom: 1px solid #eee; }
                .total-row.internal { background: #fff8f8; color: #E30613; }
                .total-row.profit { background: #f0fdf4; color: #059669; font-weight: bold; font-size: 18px; border-bottom: none; }
              }
            `}} />
            <div className="header">
              <div>
                <div className="brand">EMIRUS <span className="brand-sub">TRAVEL</span></div>
                <div style={{fontSize: '12px', color: '#666', marginTop: '5px'}}>Internal Accounting Record</div>
              </div>
              <div style={{textAlign: dir === 'rtl' ? 'left' : 'right'}}>
                <div className="title">INTERNAL INVOICE</div>
                <div style={{fontSize: '14px', color: '#000'}}>#{invoice.invoiceNumber}</div>
                <div style={{fontSize: '14px', color: '#666'}}>Date: {formatShortDate(invoice.createdAt, language)}</div>
                <div style={{fontSize: '14px', color: '#666'}}>Agent: {invoice.employeeName}</div>
              </div>
            </div>

            <div className="grid-2">
              <div className="col">
                <div className="label">Customer</div>
                <div className="val">{invoice.customerName}</div>
                <div className="label">Phone</div>
                <div className="val">{invoice.customerPhone || "-"}</div>
              </div>
              <div className="col">
                <div className="label">Booking Ref</div>
                <div className="val">{invoice.bookingNumber || "-"}</div>
                <div className="label">Ticket Number</div>
                <div className="val">{invoice.ticketNumber || "-"}</div>
              </div>
            </div>

            <div className="totals">
              <div className="total-row">
                <span>Sale Amount</span>
                <span style={{fontWeight: 'bold'}}>{formatCurrency(invoice.saleAmount, currency, language)}</span>
              </div>
              <div className="total-row internal">
                <span>Net Cost</span>
                <span>{formatCurrency(invoice.cost, currency, language)}</span>
              </div>
              <div className="total-row profit">
                <span>Gross Profit</span>
                <span>{formatCurrency(invoice.profit, currency, language)}</span>
              </div>
            </div>
            
            <div style={{marginTop: '50px', fontSize: '12px', color: '#888', textAlign: 'center', borderTop: '1px solid #eee', paddingTop: '20px'}}>
              Confidential Document - For Internal Use Only
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
