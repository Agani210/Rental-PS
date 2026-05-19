import { useState, useEffect } from "react";
import {
  useGetActiveSessions, getGetActiveSessionsQueryKey,
  useListSessions, getListSessionsQueryKey,
  useListPsUnits, getListPsUnitsQueryKey,
  useCreateSession, useEndSession,
  useListMembers, getListMembersQueryKey,
} from "@workspace/api-client-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { Play, Square, Receipt, Plus, CreditCard, Loader2, Gift } from "lucide-react";

function elapsed(startTime: string) {
  const now = new Date();
  const start = new Date(startTime);
  const diff = Math.floor((now.getTime() - start.getTime()) / 1000);
  const h = Math.floor(diff / 3600).toString().padStart(2, "0");
  const m = Math.floor((diff % 3600) / 60).toString().padStart(2, "0");
  const s = (diff % 60).toString().padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function remaining(startTime: string, plannedDurationMinutes: number | null | undefined) {
  if (!plannedDurationMinutes) return null;
  const now = new Date();
  const start = new Date(startTime);
  const elapsedSec = Math.floor((now.getTime() - start.getTime()) / 1000);
  const plannedSec = plannedDurationMinutes * 60;
  const remSec = plannedSec - elapsedSec;
  if (remSec <= 0) return "HABIS";
  const h = Math.floor(remSec / 3600).toString().padStart(2, "0");
  const m = Math.floor((remSec % 3600) / 60).toString().padStart(2, "0");
  const s = (remSec % 60).toString().padStart(2, "0");
  return `${h}:${m}:${s}`;
}

const startSchema = z.object({
  psUnitId: z.coerce.number().min(1, "Pilih PS unit"),
  rfidCode: z.string().optional(),
  guestName: z.string().optional(),
  plannedDurationHours: z.coerce.number().min(0).optional(),
}).refine(d => d.rfidCode || d.guestName, { message: "Masukkan kode RFID atau nama tamu", path: ["guestName"] });
type StartForm = z.infer<typeof startSchema>;

const endSchema = z.object({
  paymentMethod: z.enum(["cash", "transfer", "card", "saldo"]),
});
type EndForm = z.infer<typeof endSchema>;

export default function Sessions() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [tick, setTick] = useState(0);
  const [startOpen, setStartOpen] = useState(false);
  const [endOpen, setEndOpen] = useState<number | null>(null);

  useEffect(() => {
    const i = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(i);
  }, []);

  const { data: activeSessions, isLoading: activeLoading } = useGetActiveSessions({
    query: { queryKey: getGetActiveSessionsQueryKey(), refetchInterval: 10000 },
  });

  const { data: sessionHistory, isLoading: historyLoading } = useListSessions(
    { status: "completed", limit: 20 },
    { query: { queryKey: getListSessionsQueryKey({ status: "completed", limit: 20 }) } }
  );

  const { data: availableUnits } = useListPsUnits({
    query: { queryKey: getListPsUnitsQueryKey() },
  });

  const startForm = useForm<StartForm>({
    resolver: zodResolver(startSchema),
    defaultValues: { psUnitId: 0, rfidCode: "", guestName: "", plannedDurationHours: 0 },
  });

  const endForm = useForm<EndForm>({
    resolver: zodResolver(endSchema),
    defaultValues: { paymentMethod: "cash" },
  });

  const createMutation = useCreateSession({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getGetActiveSessionsQueryKey() });
        qc.invalidateQueries({ queryKey: getListPsUnitsQueryKey() });
        toast({ title: "Sesi berhasil dimulai" });
        setStartOpen(false);
        startForm.reset();
      },
      onError: (err: unknown) => {
        const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
        toast({ title: "Gagal memulai sesi", description: msg || "Terjadi kesalahan", variant: "destructive" });
      },
    },
  });

  const endMutation = useEndSession({
    mutation: {
      onSuccess: (data) => {
        qc.invalidateQueries({ queryKey: getGetActiveSessionsQueryKey() });
        qc.invalidateQueries({ queryKey: getListSessionsQueryKey() });
        qc.invalidateQueries({ queryKey: getListPsUnitsQueryKey() });
        setEndOpen(null);
        endForm.reset();
        setLocation(`/sessions/${data.sessionId}/receipt`);
      },
      onError: (err: unknown) => {
        const msg = (err as { response?: { data?: { error?: string } }; message?: string })?.response?.data?.error
          ?? (err as { message?: string })?.message
          ?? "Terjadi kesalahan";
        toast({ title: "Gagal mengakhiri sesi", description: msg, variant: "destructive" });
      },
    },
  });

  function onStartSubmit(values: StartForm) {
    const plannedDurationMinutes = values.plannedDurationHours && values.plannedDurationHours > 0
      ? Math.round(values.plannedDurationHours * 60)
      : undefined;
    createMutation.mutate({
      data: {
        psUnitId: values.psUnitId,
        rfidCode: values.rfidCode || undefined,
        guestName: values.guestName || undefined,
        plannedDurationMinutes,
      },
    });
  }

  function onEndSubmit(values: EndForm) {
    if (!endOpen) return;
    endMutation.mutate({ id: endOpen, data: values });
  }

  const freeUnits = (availableUnits || []).filter(u => u.status === "available");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Manajemen Sesi</h1>
          <p className="text-muted-foreground text-sm mt-1">Kelola sesi rental PlayStation</p>
        </div>
        <Button onClick={() => setStartOpen(true)} data-testid="button-start-session">
          <Plus className="w-4 h-4 mr-2" />
          Mulai Sesi
        </Button>
      </div>

      <Tabs defaultValue="active">
        <TabsList className="bg-card border border-card-border">
          <TabsTrigger value="active" data-testid="tab-active">Sesi Aktif ({(activeSessions || []).length})</TabsTrigger>
          <TabsTrigger value="history" data-testid="tab-history">Riwayat Sesi</TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="mt-4">
          {activeLoading ? (
            <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
          ) : (activeSessions || []).length === 0 ? (
            <div className="py-16 text-center text-muted-foreground">Tidak ada sesi aktif saat ini</div>
          ) : (
            <div className="space-y-3">
              {(activeSessions || []).map(session => (
                <div key={session.id} className="bg-card border border-red-400/30 rounded-xl p-4 flex items-center gap-4" data-testid={`active-session-${session.id}`}>
                  <div className="w-3 h-3 rounded-full bg-red-400 animate-pulse flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-foreground">{session.psUnitName}</span>
                      <span className="text-xs text-muted-foreground">{session.psType}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">{session.memberName || session.guestName || "Tamu"}</p>
                    <p className="text-xs text-muted-foreground">Mulai: {new Date(session.startTime).toLocaleTimeString("id-ID")}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="font-mono text-primary font-bold text-lg" data-testid={`timer-${session.id}`}>{elapsed(session.startTime)}</div>
                    {session.plannedDurationMinutes ? (() => {
                      const rem = remaining(session.startTime, session.plannedDurationMinutes);
                      return (
                        <div className={`text-xs font-mono font-semibold ${rem === "HABIS" ? "text-red-400 animate-pulse" : "text-yellow-400"}`}>
                          {rem === "HABIS" ? "⏰ WAKTU HABIS" : `sisa ${rem}`}
                        </div>
                      );
                    })() : null}
                    <div className="text-red-300 font-semibold" data-testid={`amount-${session.id}`}>{formatRupiah(session.currentAmount)}</div>
                    <div className="text-xs text-muted-foreground">{formatRupiah(session.hourlyRate)}/jam</div>
                  </div>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      setEndOpen(session.id);
                      endForm.reset({ paymentMethod: session.memberId ? "saldo" : "cash" });
                    }}
                    data-testid={`button-end-session-${session.id}`}
                  >
                    <Square className="w-3.5 h-3.5 mr-1.5" />
                    Selesai
                  </Button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <div className="bg-card border border-card-border rounded-xl overflow-hidden">
            {historyLoading ? (
              <div className="p-4 space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
            ) : (sessionHistory?.data || []).length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">Belum ada riwayat sesi</div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-card-border text-xs text-muted-foreground uppercase tracking-wider">
                    <th className="text-left p-4">Unit</th>
                    <th className="text-left p-4">Pemain</th>
                    <th className="text-left p-4">Waktu</th>
                    <th className="text-right p-4">Durasi</th>
                    <th className="text-right p-4">Tagihan</th>
                    <th className="text-center p-4">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {(sessionHistory?.data || []).map(s => (
                    <tr key={s.id} className="border-b border-card-border last:border-0" data-testid={`history-row-${s.id}`}>
                      <td className="p-4">
                        <div className="font-medium text-foreground">{s.psUnitName}</div>
                        <div className="text-xs text-muted-foreground">{s.psType}</div>
                      </td>
                      <td className="p-4 text-sm text-foreground">{s.memberName || s.guestName || "Tamu"}</td>
                      <td className="p-4 text-muted-foreground text-xs">
                        {new Date(s.startTime).toLocaleString("id-ID")}
                      </td>
                      <td className="p-4 text-right text-sm text-foreground">{s.durationMinutes ? `${s.durationMinutes} menit` : "-"}</td>
                      <td className="p-4 text-right font-semibold text-foreground">{s.amount ? formatRupiah(s.amount) : "-"}</td>
                      <td className="p-4">
                        <div className="flex justify-center">
                          <Button size="sm" variant="ghost" onClick={() => setLocation(`/sessions/${s.id}/receipt`)} data-testid={`button-receipt-${s.id}`}>
                            <Receipt className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Start Session Dialog */}
      <Dialog open={startOpen} onOpenChange={setStartOpen}>
        <DialogContent className="bg-card border-card-border">
          <DialogHeader>
            <DialogTitle>Mulai Sesi Rental</DialogTitle>
          </DialogHeader>
          <Form {...startForm}>
            <form onSubmit={startForm.handleSubmit(onStartSubmit)} className="space-y-4">
              <FormField control={startForm.control} name="psUnitId" render={({ field }) => (
                <FormItem>
                  <FormLabel>PS Unit</FormLabel>
                  <Select onValueChange={v => field.onChange(Number(v))} value={field.value ? String(field.value) : ""}>
                    <FormControl><SelectTrigger data-testid="select-ps-unit"><SelectValue placeholder="Pilih unit PS..." /></SelectTrigger></FormControl>
                    <SelectContent>
                      {freeUnits.map(u => (
                        <SelectItem key={u.id} value={String(u.id)}>
                          {u.name} — {u.psType} ({formatRupiah(u.hourlyRate)}/jam)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={startForm.control} name="rfidCode" render={({ field }) => (
                <FormItem>
                  <FormLabel>Kode RFID Member (opsional)</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input {...field} className="pl-10 font-mono" placeholder="Scan kartu RFID..." data-testid="input-rfid" />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="relative flex items-center gap-3">
                <div className="flex-1 h-px bg-border" />
                <span className="text-xs text-muted-foreground">atau</span>
                <div className="flex-1 h-px bg-border" />
              </div>
              <FormField control={startForm.control} name="guestName" render={({ field }) => (
                <FormItem>
                  <FormLabel>Nama Tamu (jika bukan member)</FormLabel>
                  <FormControl><Input {...field} placeholder="Masukkan nama tamu..." data-testid="input-guest-name" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={startForm.control} name="plannedDurationHours" render={({ field }) => (
                <FormItem>
                  <FormLabel>Durasi Bermain (jam)</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="number"
                      min={0}
                      step={0.5}
                      placeholder="Contoh: 1, 1.5, 2 (opsional)"
                      data-testid="input-planned-duration"
                    />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">Kosongkan jika durasi tidak ditentukan</p>
                  <FormMessage />
                </FormItem>
              )} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setStartOpen(false)}>Batal</Button>
                <Button type="submit" disabled={createMutation.isPending} data-testid="button-confirm-start">
                  {createMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  <Play className="w-4 h-4 mr-2" />
                  Mulai Sesi
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* End Session Dialog */}
      <Dialog open={!!endOpen} onOpenChange={() => setEndOpen(null)}>
        <DialogContent className="bg-card border-card-border">
          <DialogHeader>
            <DialogTitle>Akhiri Sesi & Bayar</DialogTitle>
          </DialogHeader>
          {endOpen && activeSessions?.find(s => s.id === endOpen) && (() => {
            const s = activeSessions.find(s => s.id === endOpen)!;
            return (
              <div className="mb-4 p-3 bg-accent/30 rounded-lg text-sm text-muted-foreground space-y-1">
                <div className="flex justify-between"><span>Unit:</span><span className="text-foreground font-medium">{s.psUnitName}</span></div>
                <div className="flex justify-between"><span>Waktu berjalan:</span><span className="text-foreground font-mono">{elapsed(s.startTime)}</span></div>
                {s.plannedDurationMinutes ? (
                  <div className="flex justify-between"><span>Durasi direncanakan:</span><span className="text-foreground font-mono">{Math.floor(s.plannedDurationMinutes / 60)}j {s.plannedDurationMinutes % 60 > 0 ? `${s.plannedDurationMinutes % 60}m` : ""}</span></div>
                ) : null}
                <div className="flex justify-between items-center border-t border-border/50 pt-1 mt-1">
                  <span className="text-foreground font-medium">Total tagihan:</span>
                  <div className="text-right">
                    <div className="text-primary font-bold text-base">{formatRupiah(s.currentAmount)}</div>
                    {s.plannedDurationMinutes ? (
                      <div className="text-xs text-yellow-400">berdasarkan durasi yang ditentukan</div>
                    ) : (
                      <div className="text-xs text-muted-foreground">berdasarkan waktu aktual</div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
          <Form {...endForm}>
            <form onSubmit={endForm.handleSubmit(onEndSubmit)} className="space-y-4">
              <FormField control={endForm.control} name="paymentMethod" render={({ field }) => {
                const activeSession = endOpen ? activeSessions?.find(s => s.id === endOpen) : null;
                const memberBalance = activeSession?.memberBalance ?? null;
                const memberBonusBalance = activeSession?.memberBonusBalance ?? null;
                const currentBill = activeSession?.currentAmount ?? 0;
                const usesBonus = memberBalance === 0 && memberBonusBalance !== null;
                const effectiveBalance = usesBonus ? memberBonusBalance! : (memberBalance ?? 0);
                const saldoSufficient = memberBalance !== null && effectiveBalance >= currentBill;
                return (
                <FormItem>
                  <FormLabel>Metode Pembayaran</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger data-testid="select-payment-method"><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      {memberBalance !== null && (
                        <SelectItem value="saldo" disabled={!saldoSufficient}>
                          {usesBonus
                            ? `Saldo Bonus (${formatRupiah(memberBonusBalance!)})${!saldoSufficient ? " — tidak mencukupi" : ""}`
                            : `Saldo Member (${formatRupiah(memberBalance)})${!saldoSufficient ? " — tidak mencukupi" : ""}`
                          }
                        </SelectItem>
                      )}
                      <SelectItem value="cash">Tunai</SelectItem>
                      <SelectItem value="transfer">Transfer Bank</SelectItem>
                      <SelectItem value="card">Kartu</SelectItem>
                    </SelectContent>
                  </Select>
                  {memberBalance !== null && field.value === "saldo" && saldoSufficient && (
                    <div className="space-y-1">
                      {usesBonus ? (
                        <div className="flex items-center gap-1.5 text-xs text-yellow-400">
                          <Gift className="w-3 h-3" />
                          <span>Saldo reguler habis — menggunakan <strong>Saldo Bonus</strong></span>
                        </div>
                      ) : null}
                      <p className="text-xs text-muted-foreground">
                        {usesBonus ? "Saldo bonus" : "Saldo"} setelah bayar: {formatRupiah(effectiveBalance - currentBill)}
                      </p>
                    </div>
                  )}
                  <FormMessage />
                </FormItem>
                );
              }} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEndOpen(null)}>Batal</Button>
                <Button type="submit" disabled={endMutation.isPending} data-testid="button-confirm-end">
                  {endMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Selesaikan & Cetak Struk
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
