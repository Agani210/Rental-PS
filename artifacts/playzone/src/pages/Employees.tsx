import { useState } from "react";
import { useListEmployees, getListEmployeesQueryKey, useCreateEmployee, useUpdateEmployee, useDeleteEmployee } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Plus, Search, Edit2, Trash2, Shield, UserCog, Loader2 } from "lucide-react";

const employeeSchema = z.object({
  name: z.string().min(1, "Nama wajib diisi"),
  username: z.string().min(3, "Username minimal 3 karakter"),
  password: z.string().min(6, "Password minimal 6 karakter").optional().or(z.literal("")),
  role: z.enum(["admin", "staff"]),
});
type EmployeeForm = z.infer<typeof employeeSchema>;

export default function Employees() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data: employees, isLoading } = useListEmployees(
    { search: search || undefined },
    { query: { queryKey: getListEmployeesQueryKey({ search: search || undefined }) } }
  );

  const form = useForm<EmployeeForm>({
    resolver: zodResolver(employeeSchema),
    defaultValues: { name: "", username: "", password: "", role: "staff" },
  });

  const createMutation = useCreateEmployee({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListEmployeesQueryKey() });
        toast({ title: "Pegawai berhasil ditambahkan" });
        setOpen(false);
        form.reset();
      },
    },
  });

  const updateMutation = useUpdateEmployee({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListEmployeesQueryKey() });
        toast({ title: "Pegawai berhasil diperbarui" });
        setOpen(false);
        setEditId(null);
        form.reset();
      },
    },
  });

  const deleteMutation = useDeleteEmployee({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListEmployeesQueryKey() });
        toast({ title: "Pegawai berhasil dihapus" });
        setDeleteId(null);
      },
    },
  });

  function handleOpen(emp?: { id: number; name: string; username: string; role: string }) {
    if (emp) {
      setEditId(emp.id);
      form.reset({ name: emp.name, username: emp.username, password: "", role: emp.role as "admin" | "staff" });
    } else {
      setEditId(null);
      form.reset({ name: "", username: "", password: "", role: "staff" });
    }
    setOpen(true);
  }

  function onSubmit(values: EmployeeForm) {
    if (editId) {
      updateMutation.mutate({
        id: editId,
        data: { name: values.name, username: values.username, password: values.password || undefined, role: values.role },
      });
    } else {
      createMutation.mutate({ data: { name: values.name, username: values.username, password: values.password!, role: values.role } });
    }
  }

  const list = employees || [];
  const filtered = list.filter(e => !search || e.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Manajemen Pegawai</h1>
          <p className="text-muted-foreground text-sm mt-1">{filtered.length} pegawai terdaftar</p>
        </div>
        <Button onClick={() => handleOpen()} data-testid="button-add-employee">
          <Plus className="w-4 h-4 mr-2" />
          Tambah Pegawai
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Cari nama pegawai..."
          className="pl-10 bg-card"
          value={search}
          onChange={e => setSearch(e.target.value)}
          data-testid="input-search-employee"
        />
      </div>

      {isLoading ? (
        <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(emp => (
            <div key={emp.id} className="bg-card border border-card-border rounded-xl p-5" data-testid={`employee-card-${emp.id}`}>
              <div className="flex items-start justify-between mb-4">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  {emp.role === "admin" ? <Shield className="w-5 h-5 text-primary" /> : <UserCog className="w-5 h-5 text-muted-foreground" />}
                </div>
                <span className={`text-xs px-2 py-1 rounded-full border font-medium capitalize ${
                  emp.role === "admin"
                    ? "text-primary border-primary/30 bg-primary/10"
                    : "text-muted-foreground border-muted-border bg-muted/20"
                }`}>
                  {emp.role}
                </span>
              </div>
              <div className="mb-1">
                <h3 className="font-semibold text-foreground">{emp.name}</h3>
                <p className="text-sm text-muted-foreground font-mono">@{emp.username}</p>
              </div>
              <p className="text-xs text-muted-foreground mb-4">
                Bergabung {new Date(emp.createdAt).toLocaleDateString("id-ID")}
              </p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="flex-1" onClick={() => handleOpen(emp)} data-testid={`button-edit-employee-${emp.id}`}>
                  <Edit2 className="w-3.5 h-3.5 mr-1.5" />
                  Edit
                </Button>
                <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => setDeleteId(emp.id)} data-testid={`button-delete-employee-${emp.id}`}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-card border-card-border">
          <DialogHeader>
            <DialogTitle>{editId ? "Edit Pegawai" : "Tambah Pegawai Baru"}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem><FormLabel>Nama Lengkap</FormLabel><FormControl><Input {...field} data-testid="input-employee-name" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="username" render={({ field }) => (
                <FormItem><FormLabel>Username</FormLabel><FormControl><Input {...field} data-testid="input-employee-username" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="password" render={({ field }) => (
                <FormItem>
                  <FormLabel>{editId ? "Password Baru (kosongkan jika tidak diubah)" : "Password"}</FormLabel>
                  <FormControl><Input {...field} type="password" data-testid="input-employee-password" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="role" render={({ field }) => (
                <FormItem>
                  <FormLabel>Role</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger data-testid="select-employee-role"><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="staff">Staff</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Batal</Button>
                <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} data-testid="button-save-employee">
                  {(createMutation.isPending || updateMutation.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {editId ? "Simpan" : "Tambah"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent className="bg-card border-card-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Pegawai?</AlertDialogTitle>
            <AlertDialogDescription>Tindakan ini tidak dapat diurungkan.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteId && deleteMutation.mutate({ id: deleteId })} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Hapus</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
