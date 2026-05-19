import { useState } from "react";
import { useListMembers, getListMembersQueryKey, useCreateMember, useUpdateMember, useDeleteMember } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { formatRupiah } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Plus, Search, Edit2, Trash2, CreditCard, Loader2 } from "lucide-react";

const memberSchema = z.object({
  name: z.string().min(1, "Nama wajib diisi"),
  phone: z.string().min(1, "No. HP wajib diisi"),
  email: z.string().optional(),
  rfidCode: z.string().optional(),
  membershipType: z.enum(["regular", "premium", "vip"]),
});
type MemberForm = z.infer<typeof memberSchema>;

const MEMBERSHIP_COLORS: Record<string, string> = {
  regular: "text-blue-400 border-blue-400/30 bg-blue-400/10",
  premium: "text-purple-400 border-purple-400/30 bg-purple-400/10",
  vip: "text-yellow-400 border-yellow-400/30 bg-yellow-400/10",
};

export default function Members() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data, isLoading } = useListMembers(
    { search: search || undefined, page, limit: 15 },
    { query: { queryKey: getListMembersQueryKey({ search: search || undefined, page, limit: 15 }) } }
  );

  const form = useForm<MemberForm>({
    resolver: zodResolver(memberSchema),
    defaultValues: { name: "", phone: "", email: "", rfidCode: "", membershipType: "regular" },
  });

  const createMutation = useCreateMember({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListMembersQueryKey() });
        toast({ title: "Member berhasil ditambahkan" });
        setOpen(false);
        form.reset();
      },
    },
  });

  const updateMutation = useUpdateMember({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListMembersQueryKey() });
        toast({ title: "Member berhasil diperbarui" });
        setOpen(false);
        setEditId(null);
        form.reset();
      },
    },
  });

  const deleteMutation = useDeleteMember({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListMembersQueryKey() });
        toast({ title: "Member berhasil dihapus" });
        setDeleteId(null);
      },
    },
  });

  function handleOpen(member?: { id: number; name: string; phone: string; email?: string | null; rfidCode?: string | null; membershipType: string }) {
    if (member) {
      setEditId(member.id);
      form.reset({
        name: member.name,
        phone: member.phone,
        email: member.email || "",
        rfidCode: member.rfidCode || "",
        membershipType: member.membershipType as "regular" | "premium" | "vip",
      });
    } else {
      setEditId(null);
      form.reset({ name: "", phone: "", email: "", rfidCode: "", membershipType: "regular" });
    }
    setOpen(true);
  }

  function onSubmit(values: MemberForm) {
    const payload = {
      name: values.name,
      phone: values.phone,
      email: values.email || undefined,
      rfidCode: values.rfidCode || undefined,
      membershipType: values.membershipType,
    };
    if (editId) {
      updateMutation.mutate({ id: editId, data: payload });
    } else {
      createMutation.mutate({ data: payload });
    }
  }

  const members = data?.data || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / 15);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Manajemen Member</h1>
          <p className="text-muted-foreground text-sm mt-1">{total} member terdaftar</p>
        </div>
        <Button onClick={() => handleOpen()} data-testid="button-add-member">
          <Plus className="w-4 h-4 mr-2" />
          Tambah Member
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Cari nama atau no. HP..."
          className="pl-10 bg-card"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          data-testid="input-search-member"
        />
      </div>

      <div className="bg-card border border-card-border rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-4 space-y-3">
            {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-16" />)}
          </div>
        ) : members.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">Belum ada member ditemukan</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-card-border text-xs text-muted-foreground uppercase tracking-wider">
                <th className="text-left p-4">Member</th>
                <th className="text-left p-4">Kontak</th>
                <th className="text-left p-4">RFID</th>
                <th className="text-left p-4">Tipe</th>
                <th className="text-right p-4">Total Sesi</th>
                <th className="text-right p-4">Total Pengeluaran</th>
                <th className="text-center p-4">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {members.map(m => (
                <tr key={m.id} className="border-b border-card-border last:border-0 hover:bg-accent/30 transition-colors" data-testid={`member-row-${m.id}`}>
                  <td className="p-4">
                    <div className="font-medium text-foreground">{m.name}</div>
                    <div className="text-xs text-muted-foreground">{m.email || "-"}</div>
                  </td>
                  <td className="p-4 text-sm text-foreground">{m.phone}</td>
                  <td className="p-4">
                    {m.rfidCode ? (
                      <span className="inline-flex items-center gap-1 text-xs text-primary border border-primary/30 bg-primary/10 px-2 py-1 rounded font-mono">
                        <CreditCard className="w-3 h-3" />
                        {m.rfidCode}
                      </span>
                    ) : (
                      <span className="text-muted-foreground text-xs">Belum terdaftar</span>
                    )}
                  </td>
                  <td className="p-4">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${MEMBERSHIP_COLORS[m.membershipType]}`}>
                      {m.membershipType}
                    </span>
                  </td>
                  <td className="p-4 text-right text-foreground">{m.totalSessions}</td>
                  <td className="p-4 text-right font-semibold text-foreground">{formatRupiah(m.totalSpent || 0)}</td>
                  <td className="p-4">
                    <div className="flex items-center justify-center gap-2">
                      <Button size="sm" variant="ghost" onClick={() => handleOpen(m)} data-testid={`button-edit-member-${m.id}`}>
                        <Edit2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setDeleteId(m.id)} data-testid={`button-delete-member-${m.id}`}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Sebelumnya</Button>
          <span className="text-sm text-muted-foreground">Halaman {page} dari {totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Berikutnya</Button>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-card border-card-border">
          <DialogHeader>
            <DialogTitle>{editId ? "Edit Member" : "Tambah Member Baru"}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem><FormLabel>Nama</FormLabel><FormControl><Input {...field} data-testid="input-member-name" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="phone" render={({ field }) => (
                <FormItem><FormLabel>No. HP</FormLabel><FormControl><Input {...field} data-testid="input-member-phone" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="email" render={({ field }) => (
                <FormItem><FormLabel>Email (opsional)</FormLabel><FormControl><Input {...field} data-testid="input-member-email" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="rfidCode" render={({ field }) => (
                <FormItem>
                  <FormLabel>Kode RFID (opsional)</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input {...field} className="pl-10 font-mono" placeholder="Scan atau ketik kode RFID" data-testid="input-member-rfid" />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="membershipType" render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipe Membership</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger data-testid="select-membership-type"><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="regular">Regular</SelectItem>
                      <SelectItem value="premium">Premium</SelectItem>
                      <SelectItem value="vip">VIP</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Batal</Button>
                <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} data-testid="button-save-member">
                  {(createMutation.isPending || updateMutation.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  {editId ? "Simpan Perubahan" : "Tambah Member"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent className="bg-card border-card-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Member?</AlertDialogTitle>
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
