import { useState } from "react";
import { useListPsUnits, getListPsUnitsQueryKey, useCreatePsUnit, useUpdatePsUnit, useDeletePsUnit } from "@workspace/api-client-react";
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
import { Plus, Edit2, Trash2, MonitorSmartphone, Loader2, Wrench, CheckCircle, PlayCircle } from "lucide-react";

const psUnitSchema = z.object({
  name: z.string().min(1, "Nama wajib diisi"),
  psType: z.enum(["PS3", "PS4", "PS5"]),
  hourlyRate: z.coerce.number().min(1000, "Tarif minimal Rp 1.000"),
});
type PsUnitForm = z.infer<typeof psUnitSchema>;

function StatusIcon({ status }: { status: string }) {
  if (status === "available") return <CheckCircle className="w-4 h-4 text-green-400" />;
  if (status === "occupied") return <PlayCircle className="w-4 h-4 text-red-400" />;
  return <Wrench className="w-4 h-4 text-yellow-400" />;
}

export default function PsUnits() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data: units, isLoading } = useListPsUnits({
    query: { queryKey: getListPsUnitsQueryKey(), refetchInterval: 10000 },
  });

  const form = useForm<PsUnitForm>({
    resolver: zodResolver(psUnitSchema),
    defaultValues: { name: "", psType: "PS4", hourlyRate: 12000 },
  });

  const createMutation = useCreatePsUnit({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListPsUnitsQueryKey() });
        toast({ title: "PS unit berhasil ditambahkan" });
        setOpen(false);
        form.reset();
      },
    },
  });

  const updateMutation = useUpdatePsUnit({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListPsUnitsQueryKey() });
        toast({ title: "PS unit berhasil diperbarui" });
        setOpen(false);
        setEditId(null);
      },
    },
  });

  const deleteMutation = useDeletePsUnit({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListPsUnitsQueryKey() });
        toast({ title: "PS unit berhasil dihapus" });
        setDeleteId(null);
      },
    },
  });

  function handleOpen(unit?: { id: number; name: string; psType: string; hourlyRate: number }) {
    if (unit) {
      setEditId(unit.id);
      form.reset({ name: unit.name, psType: unit.psType as "PS4" | "PS5", hourlyRate: unit.hourlyRate });
    } else {
      setEditId(null);
      form.reset({ name: "", psType: "PS4", hourlyRate: 12000 });
    }
    setOpen(true);
  }

  function toggleMaintenance(unit: { id: number; status: string }) {
    const newStatus = unit.status === "maintenance" ? "available" : "maintenance";
    updateMutation.mutate({ id: unit.id, data: { status: newStatus } });
  }

  function onSubmit(values: PsUnitForm) {
    if (editId) {
      updateMutation.mutate({ id: editId, data: values });
    } else {
      createMutation.mutate({ data: values });
    }
  }

  const list = units || [];
  const available = list.filter(u => u.status === "available").length;
  const occupied = list.filter(u => u.status === "occupied").length;
  const maintenance = list.filter(u => u.status === "maintenance").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Manajemen PS Unit</h1>
          <p className="text-muted-foreground text-sm mt-1">
            <span className="text-green-400">{available} tersedia</span>
            {" · "}
            <span className="text-red-400">{occupied} terpakai</span>
            {" · "}
            <span className="text-yellow-400">{maintenance} maintenance</span>
          </p>
        </div>
        <Button onClick={() => handleOpen()} data-testid="button-add-psunit">
          <Plus className="w-4 h-4 mr-2" />
          Tambah Unit
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-48 rounded-xl" />)}
        </div>
      ) : list.length === 0 ? (
        <div className="py-16 text-center text-muted-foreground">Belum ada PS unit terdaftar</div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {list.map(unit => {
            const borderColor = unit.status === "available" ? "border-green-400/40" : unit.status === "occupied" ? "border-red-400/40" : "border-yellow-400/40";
            const statusLabel = unit.status === "available" ? "Tersedia" : unit.status === "occupied" ? "Dipakai" : "Maintenance";
            const statusClass = unit.status === "available" ? "text-green-400" : unit.status === "occupied" ? "text-red-400" : "text-yellow-400";

            return (
              <div key={unit.id} className={`bg-card border ${borderColor} rounded-xl p-4`} data-testid={`psunit-card-${unit.id}`}>
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <MonitorSmartphone className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusIcon status={unit.status} />
                    <span className={`text-xs font-medium ${statusClass}`}>{statusLabel}</span>
                  </div>
                </div>

                <h3 className="font-bold text-foreground mb-0.5">{unit.name}</h3>
                <p className="text-xs text-muted-foreground mb-1">{unit.psType}</p>
                <p className="text-sm font-semibold text-primary mb-3">{formatRupiah(unit.hourlyRate)}/jam</p>

                {unit.status === "occupied" && unit.currentMemberName && (
                  <p className="text-xs text-muted-foreground mb-3 truncate">Pemain: {unit.currentMemberName}</p>
                )}

                <div className="flex gap-1.5 flex-wrap">
                  <Button size="sm" variant="outline" className="flex-1 text-xs" onClick={() => handleOpen(unit)} data-testid={`button-edit-psunit-${unit.id}`}>
                    <Edit2 className="w-3 h-3 mr-1" />
                    Edit
                  </Button>
                  {unit.status !== "occupied" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className={`text-xs ${unit.status === "maintenance" ? "text-green-400 border-green-400/30" : "text-yellow-400 border-yellow-400/30"}`}
                      onClick={() => toggleMaintenance(unit)}
                      data-testid={`button-maintenance-${unit.id}`}
                    >
                      {unit.status === "maintenance" ? "Aktifkan" : "Maintenance"}
                    </Button>
                  )}
                  {unit.status !== "occupied" && (
                    <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive px-2" onClick={() => setDeleteId(unit.id)} data-testid={`button-delete-psunit-${unit.id}`}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-card border-card-border">
          <DialogHeader>
            <DialogTitle>{editId ? "Edit PS Unit" : "Tambah PS Unit"}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem><FormLabel>Nama Unit</FormLabel><FormControl><Input {...field} placeholder="Contoh: PS5 Unit 1" data-testid="input-psunit-name" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="psType" render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipe PS</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger data-testid="select-ps-type"><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="PS3">PS3</SelectItem>
                      <SelectItem value="PS4">PS4</SelectItem>
                      <SelectItem value="PS5">PS5</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="hourlyRate" render={({ field }) => (
                <FormItem><FormLabel>Tarif per Jam (Rp)</FormLabel><FormControl><Input {...field} type="number" min={1000} step={1000} data-testid="input-hourly-rate" /></FormControl><FormMessage /></FormItem>
              )} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Batal</Button>
                <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} data-testid="button-save-psunit">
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
            <AlertDialogTitle>Hapus PS Unit?</AlertDialogTitle>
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
