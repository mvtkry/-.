import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useI18n } from "@/lib/i18n";
import { useCreateInvoice, CreateInvoiceRequestCurrency } from "@workspace/api-client-react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency } from "@/lib/formatters";
import { ArrowLeft, Calculator, FileText, User, Tag, Building2 } from "lucide-react";
import { format } from "date-fns";
import type { Supplier } from "./Suppliers";

export const PAYMENT_METHODS = [
  { value: "cash",            en: "Cash",                      ar: "كاش" },
  { value: "bank_transfer",   en: "Bank Transfer",             ar: "تحويل بنكي" },
  { value: "visa",            en: "Visa",                      ar: "فيزا" },
  { value: "payment_link",    en: "Payment Link",              ar: "بايمنت لينك" },
  { value: "ansari_exchange", en: "Ansari Exchange Transfer",  ar: "تحويل أنصاري للصرافة" },
];

const invoiceSchema = z.object({
  customerName: z.string().min(2, "Customer name must be at least 2 characters"),
  customerPhone: z.string().optional(),
  ticketNumber: z.string().optional(),
  bookingNumber: z.string().optional(),
  saleAmount: z.coerce.number().min(0.01, "Sale amount must be greater than 0"),
  cost: z.coerce.number().min(0, "Cost cannot be negative"),
  currency: z.enum(["AED", "USD"] as const),
  bookingDate: z.string().min(1, "Booking date is required"),
  notes: z.string().optional(),
  supplierId: z.string().optional(),
  paymentMethod: z.string().optional(),
  remainingAmount: z.coerce.number().min(0).optional().default(0),
});

type InvoiceFormValues = z.infer<typeof invoiceSchema>;

export default function InvoiceNew() {
  const { t, language } = useI18n();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const createInvoiceMutation = useCreateInvoice();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [suppliersLoading, setSuppliersLoading] = useState(true);

  useEffect(() => {
    fetch("/api/suppliers", { credentials: "include" })
      .then(r => r.json())
      .then(data => setSuppliers(data.suppliers || []))
      .catch(() => setSuppliers([]))
      .finally(() => setSuppliersLoading(false));
  }, []);

  const form = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: {
      customerName: "",
      customerPhone: "",
      ticketNumber: "",
      bookingNumber: "",
      saleAmount: 0,
      cost: 0,
      currency: "AED",
      bookingDate: format(new Date(), "yyyy-MM-dd"),
      notes: "",
      supplierId: "",
      paymentMethod: "",
      remainingAmount: 0,
    },
  });

  const saleAmount = useWatch({ control: form.control, name: "saleAmount" }) || 0;
  const cost = useWatch({ control: form.control, name: "cost" }) || 0;
  const currency = useWatch({ control: form.control, name: "currency" }) || "AED";
  
  const profit = saleAmount - cost;

  const onSubmit = (values: InvoiceFormValues) => {
    const payload: any = { ...values };
    if (values.supplierId && values.supplierId !== "none") {
      payload.supplierId = parseInt(values.supplierId);
    } else {
      delete payload.supplierId;
    }

    createInvoiceMutation.mutate({ data: payload }, {
      onSuccess: (data) => {
        toast({
          title: t("common.success"),
          description: "Invoice created successfully",
        });
        setLocation(`/invoices/${data.id}`);
      },
      onError: (err: any) => {
        const msg = err?.data?.message || err?.message || "Failed to create invoice";
        toast({
          title: t("common.error"),
          description: msg,
          variant: "destructive",
        });
      }
    });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={() => setLocation("/invoices")}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <h1 className="text-3xl font-serif font-bold text-foreground">{t("invoices.createTitle")}</h1>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          <div className="lg:col-span-2 space-y-6">
            <Card className="border-border shadow-sm">
              <CardHeader className="bg-secondary/30 pb-4 border-b border-border">
                <CardTitle className="text-lg flex items-center gap-2">
                  <User className="w-5 h-5 text-muted-foreground" />
                  Customer Details
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="customerName"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>{t("invoices.customerName")} *</FormLabel>
                      <FormControl>
                        <Input placeholder="John Doe" {...field} className="bg-background" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="customerPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("invoices.customerPhone")}</FormLabel>
                      <FormControl>
                        <Input placeholder="+971 50 123 4567" {...field} className="bg-background" dir="ltr" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="bookingDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("invoices.bookingDate")} *</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} className="bg-background" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <Card className="border-border shadow-sm">
              <CardHeader className="bg-secondary/30 pb-4 border-b border-border">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-muted-foreground" />
                  Supplier
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <FormField
                  control={form.control}
                  name="supplierId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Select Supplier</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="bg-background">
                            <SelectValue placeholder={suppliersLoading ? "Loading suppliers..." : "Select a supplier (optional)"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="none">— No Supplier —</SelectItem>
                          {suppliers.map(s => (
                            <SelectItem key={s.id} value={String(s.id)}>
                              <span className="font-medium">{s.name}</span>
                              <span className="text-muted-foreground ml-2 text-xs">({s.category})</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <Card className="border-border shadow-sm">
              <CardHeader className="bg-secondary/30 pb-4 border-b border-border">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Tag className="w-5 h-5 text-muted-foreground" />
                  Booking Reference
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="ticketNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("invoices.ticketNumber")}</FormLabel>
                      <FormControl>
                        <Input placeholder="176-1234567890" {...field} className="bg-background" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="bookingNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("invoices.bookingNumber")}</FormLabel>
                      <FormControl>
                        <Input placeholder="PNR-XYZ" {...field} className="bg-background" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>{t("invoices.notes")}</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Additional details..." {...field} className="bg-background resize-none" rows={3} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-1 space-y-6">
            <Card className="border-border shadow-sm sticky top-6">
              <CardHeader className="bg-secondary/30 pb-4 border-b border-border">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Calculator className="w-5 h-5 text-muted-foreground" />
                  Financials
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6 space-y-4">
                <FormField
                  control={form.control}
                  name="currency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("invoices.currency")} *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger className="bg-background">
                            <SelectValue placeholder="Select currency" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="AED">AED - Emirati Dirham</SelectItem>
                          <SelectItem value="USD">USD - US Dollar</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="saleAmount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("invoices.saleAmount")} *</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" {...field} className="bg-background text-lg font-medium" dir="ltr" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="cost"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("invoices.cost")} *</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" {...field} className="bg-background" dir="ltr" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="remainingAmount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("invoices.remainingAmount")}</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" min="0" {...field} className="bg-background" dir="ltr" placeholder="0.00" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="paymentMethod"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("invoices.paymentMethod")}</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="bg-background">
                            <SelectValue placeholder={language === "ar" ? "اختر طريقة الدفع" : "Select payment method"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {PAYMENT_METHODS.map(pm => (
                            <SelectItem key={pm.value} value={pm.value}>
                              {language === "ar" ? pm.ar : pm.en}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="pt-4 mt-2 border-t border-border">
                  <div className="flex justify-between items-center bg-secondary/50 p-3 rounded-lg border border-border">
                    <span className="font-semibold">{t("invoices.profit")}</span>
                    <span className={`font-bold text-lg ${profit > 0 ? 'text-emerald-600' : profit < 0 ? 'text-destructive' : ''}`}>
                      {formatCurrency(profit, currency, language)}
                    </span>
                  </div>
                </div>

                <div className="pt-2">
                  <Button 
                    type="submit" 
                    className="w-full h-12 text-base shadow-md"
                    disabled={createInvoiceMutation.isPending}
                  >
                    <FileText className="w-5 h-5 mr-2" />
                    {createInvoiceMutation.isPending ? t("common.loading") : t("common.save")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

        </form>
      </Form>
    </div>
  );
}
