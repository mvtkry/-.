import { useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n";
import { useGetMe } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Building2, Plus, Pencil, Trash2, Search, Phone } from "lucide-react";
import { useLocation } from "wouter";

export type Supplier = {
  id: number;
  name: string;
  category: string;
  contactInfo: string | null;
  createdAt: string;
  updatedAt: string;
};

const SUPPLIER_CATEGORIES = [
  "Airlines",
  "Hotels",
  "Car Rental",
  "Tours & Activities",
  "Visa Services",
  "Insurance",
  "Ground Transportation",
  "Cruise Lines",
  "Other",
];

async function fetchSuppliers(): Promise<Supplier[]> {
  const res = await fetch("/api/suppliers", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch suppliers");
  const data = await res.json();
  return data.suppliers;
}

async function createSupplier(body: { name: string; category: string; contactInfo?: string }): Promise<Supplier> {
  const res = await fetch("/api/suppliers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to create supplier");
  }
  return res.json();
}

async function updateSupplier(id: number, body: { name?: string; category?: string; contactInfo?: string }): Promise<Supplier> {
  const res = await fetch(`/api/suppliers/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to update supplier");
  }
  return res.json();
}

async function deleteSupplier(id: number): Promise<void> {
  const res = await fetch(`/api/suppliers/${id}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to delete supplier");
  }
}

type FormState = { name: string; category: string; contactInfo: string };
const defaultForm: FormState = { name: "", category: "", contactInfo: "" };

export default function SuppliersPage() {
  const { t } = useI18n();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const { data: user } = useGetMe();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [saving, setSaving] = useState(false);

  const isManager = user?.role === "manager";

  useEffect(() => {
    if (!isManager) {
      setLocation("/invoices");
      return;
    }
    loadSuppliers();
  }, [isManager]);

  async function loadSuppliers() {
    setIsLoading(true);
    try {
      const data = await fetchSuppliers();
      setSuppliers(data);
    } catch {
      toast({ title: "Error", description: "Failed to load suppliers", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }

  function openCreate() {
    setEditingSupplier(null);
    setForm(defaultForm);
    setDialogOpen(true);
  }

  function openEdit(supplier: Supplier) {
    setEditingSupplier(supplier);
    setForm({ name: supplier.name, category: supplier.category, contactInfo: supplier.contactInfo || "" });
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.name.trim() || !form.category.trim()) {
      toast({ title: "Validation Error", description: "Name and Category are required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      if (editingSupplier) {
        const updated = await updateSupplier(editingSupplier.id, {
          name: form.name.trim(),
          category: form.category.trim(),
          contactInfo: form.contactInfo.trim() || undefined,
        });
        setSuppliers(prev => prev.map(s => s.id === updated.id ? updated : s));
        toast({ title: "Success", description: "Supplier updated successfully" });
      } else {
        const created = await createSupplier({
          name: form.name.trim(),
          category: form.category.trim(),
          contactInfo: form.contactInfo.trim() || undefined,
        });
        setSuppliers(prev => [...prev, created]);
        toast({ title: "Success", description: "Supplier created successfully" });
      }
      setDialogOpen(false);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    try {
      await deleteSupplier(id);
      setSuppliers(prev => prev.filter(s => s.id !== id));
      toast({ title: "Success", description: "Supplier deleted" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  }

  const filtered = suppliers.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.category.toLowerCase().includes(search.toLowerCase()) ||
    (s.contactInfo || "").toLowerCase().includes(search.toLowerCase())
  );

  if (!isManager) return null;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground flex items-center gap-3">
            <Building2 className="w-8 h-8 text-primary" />
            Suppliers
          </h1>
          <p className="text-muted-foreground mt-1">Manage your travel suppliers and partners</p>
        </div>
        <Button onClick={openCreate} className="bg-primary hover:bg-primary/90 shadow-md">
          <Plus className="w-4 h-4 mr-2" />
          Add Supplier
        </Button>
      </div>

      <Card className="border-border shadow-sm">
        <CardHeader className="bg-secondary/30 pb-4 border-b border-border">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search suppliers..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 bg-background"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead>Supplier Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Contact Info</TableHead>
                <TableHead className="text-right w-24">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 4 }).map((_, j) => (
                      <TableCell key={j}><div className="h-5 bg-muted animate-pulse rounded" /></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : filtered.length > 0 ? (
                filtered.map(supplier => (
                  <TableRow key={supplier.id} className="hover:bg-muted/40">
                    <TableCell className="font-semibold">{supplier.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs border-primary/30 text-primary bg-primary/5">
                        {supplier.category}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {supplier.contactInfo ? (
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {supplier.contactInfo}
                        </span>
                      ) : (
                        <span className="italic text-muted-foreground/60">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(supplier)}>
                          <Pencil className="w-4 h-4 text-muted-foreground" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive">
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Supplier</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete <strong>{supplier.name}</strong>? This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleDelete(supplier.id)} className="bg-destructive hover:bg-destructive/90">
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                    {search ? "No suppliers match your search" : "No suppliers yet. Add your first supplier."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              {editingSupplier ? "Edit Supplier" : "Add New Supplier"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="sup-name">Supplier Name *</Label>
              <Input
                id="sup-name"
                placeholder="e.g. Emirates Airlines"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                className="bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sup-category">Category *</Label>
              <select
                id="sup-category"
                value={form.category}
                onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <option value="">Select a category...</option>
                {SUPPLIER_CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sup-contact">Contact Info</Label>
              <Input
                id="sup-contact"
                placeholder="e.g. +971 4 123 4567 or contact@supplier.com"
                value={form.contactInfo}
                onChange={e => setForm(f => ({ ...f, contactInfo: e.target.value }))}
                className="bg-background"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving} className="bg-primary hover:bg-primary/90">
              {saving ? "Saving..." : editingSupplier ? "Save Changes" : "Add Supplier"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
