import { useState, useEffect } from "react";
import { useLocation } from "wouter";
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
import { Search, Plus, Building2, User, Trash2, Eye, TrendingUp } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export type AccountClient = {
  id: number;
  name: string;
  type: "company" | "customer";
  phone: string | null;
  email: string | null;
  notes: string | null;
  createdAt: string;
};

async function apiCall(url: string, opts?: RequestInit) {
  const res = await fetch(url, { credentials: "include", ...opts });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || "Request failed");
  }
  return res.json();
}

export default function Accounts() {
  const { language } = useI18n();
  const [, setLocation] = useLocation();
  const { data: user } = useGetMe();
  const { toast } = useToast();
  const isManager = user?.role === "manager";

  const [clients, setClients] = useState<AccountClient[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({ name: "", type: "customer", phone: "", email: "", notes: "" });
  const [saving, setSaving] = useState(false);

  const fetchClients = () => {
    setLoading(true);
    apiCall("/api/accounts/clients")
      .then(setClients)
      .catch(() => setClients([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchClients(); }, []);

  const filtered = clients.filter(c =>
    !search || c.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleAdd = async () => {
    if (!addForm.name.trim()) return;
    setSaving(true);
    try {
      await apiCall("/api/accounts/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(addForm),
      });
      toast({ title: language === "ar" ? "تم الإضافة" : "Client added" });
      setAddOpen(false);
      setAddForm({ name: "", type: "customer", phone: "", email: "", notes: "" });
      fetchClients();
    } catch (e: any) {
      toast({ title: language === "ar" ? "خطأ" : "Error", description: e.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiCall(`/api/accounts/clients/${id}`, { method: "DELETE" });
      toast({ title: language === "ar" ? "تم الحذف" : "Deleted" });
      fetchClients();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">
            {language === "ar" ? "حسابات العملاء" : "Client Accounts"}
          </h1>
          <p className="text-muted-foreground mt-1">
            {language === "ar" ? "إدارة عملائك ومتابعة حركات الحسابات" : "Manage clients and track account transactions"}
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)} className="bg-primary hover:bg-primary/90 shadow-md">
          <Plus className="w-4 h-4 mr-2" />
          {language === "ar" ? "عميل جديد" : "New Client"}
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Card className="border-border shadow-sm">
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground mb-1">{language === "ar" ? "إجمالي العملاء" : "Total Clients"}</p>
            <p className="text-2xl font-bold text-foreground">{clients.length}</p>
          </CardContent>
        </Card>
        <Card className="border-border shadow-sm">
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground mb-1">{language === "ar" ? "شركات" : "Companies"}</p>
            <p className="text-2xl font-bold text-primary">{clients.filter(c => c.type === "company").length}</p>
          </CardContent>
        </Card>
        <Card className="border-border shadow-sm col-span-2 md:col-span-1">
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground mb-1">{language === "ar" ? "أفراد" : "Customers"}</p>
            <p className="text-2xl font-bold text-foreground">{clients.filter(c => c.type === "customer").length}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border shadow-sm">
        <CardHeader className="pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder={language === "ar" ? "بحث عن عميل..." : "Search clients..."}
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              {language === "ar" ? "لا توجد عملاء" : "No clients found"}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-secondary/30">
                  <TableHead className="font-semibold">{language === "ar" ? "الاسم" : "Name"}</TableHead>
                  <TableHead className="font-semibold">{language === "ar" ? "النوع" : "Type"}</TableHead>
                  <TableHead className="font-semibold">{language === "ar" ? "الهاتف" : "Phone"}</TableHead>
                  <TableHead className="font-semibold">{language === "ar" ? "البريد" : "Email"}</TableHead>
                  <TableHead className="font-semibold text-right">{language === "ar" ? "إجراءات" : "Actions"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map(client => (
                  <TableRow key={client.id} className="hover:bg-muted/50 cursor-pointer" onClick={() => setLocation(`/accounts/${client.id}`)}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {client.type === "company"
                          ? <Building2 className="w-4 h-4 text-primary" />
                          : <User className="w-4 h-4 text-muted-foreground" />}
                        <span className="font-medium">{client.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={client.type === "company" ? "default" : "secondary"} className={client.type === "company" ? "bg-primary/10 text-primary border-primary/20" : ""}>
                        {client.type === "company"
                          ? (language === "ar" ? "شركة" : "Company")
                          : (language === "ar" ? "فرد" : "Customer")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{client.phone || "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{client.email || "—"}</TableCell>
                    <TableCell className="text-right" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={() => setLocation(`/accounts/${client.id}`)}>
                          <Eye className="w-4 h-4" />
                        </Button>
                        {isManager && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive">
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>{language === "ar" ? "تأكيد الحذف" : "Confirm Delete"}</AlertDialogTitle>
                                <AlertDialogDescription>
                                  {language === "ar" ? "سيتم حذف العميل وجميع حركاته. هذا الإجراء لا يمكن التراجع عنه." : "This will delete the client and all their transactions. This cannot be undone."}
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>{language === "ar" ? "إلغاء" : "Cancel"}</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDelete(client.id)} className="bg-destructive hover:bg-destructive/90">
                                  {language === "ar" ? "حذف" : "Delete"}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add Client Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {language === "ar" ? "إضافة عميل جديد" : "Add New Client"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>{language === "ar" ? "الاسم *" : "Name *"}</Label>
              <Input
                value={addForm.name}
                onChange={e => setAddForm(f => ({ ...f, name: e.target.value }))}
                placeholder={language === "ar" ? "اسم العميل أو الشركة" : "Client or company name"}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{language === "ar" ? "النوع" : "Type"}</Label>
              <Select value={addForm.type} onValueChange={v => setAddForm(f => ({ ...f, type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="customer">{language === "ar" ? "فرد / عميل" : "Individual / Customer"}</SelectItem>
                  <SelectItem value="company">{language === "ar" ? "شركة" : "Company"}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>{language === "ar" ? "الهاتف" : "Phone"}</Label>
                <Input value={addForm.phone} onChange={e => setAddForm(f => ({ ...f, phone: e.target.value }))} dir="ltr" />
              </div>
              <div className="space-y-1.5">
                <Label>{language === "ar" ? "البريد الإلكتروني" : "Email"}</Label>
                <Input value={addForm.email} onChange={e => setAddForm(f => ({ ...f, email: e.target.value }))} dir="ltr" type="email" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{language === "ar" ? "ملاحظات" : "Notes"}</Label>
              <Textarea value={addForm.notes} onChange={e => setAddForm(f => ({ ...f, notes: e.target.value }))} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>{language === "ar" ? "إلغاء" : "Cancel"}</Button>
            <Button onClick={handleAdd} disabled={saving || !addForm.name.trim()} className="bg-primary hover:bg-primary/90">
              {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" /> : null}
              {language === "ar" ? "إضافة" : "Add Client"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
