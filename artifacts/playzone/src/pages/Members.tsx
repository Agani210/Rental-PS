import { useState } from "react";
import {
  useListMembers, getListMembersQueryKey,
  useCreateMember, useUpdateMember, useDeleteMember,
  useToggleMemberStatus, useTopUpMemberBalance,
  useGetTopupHistory, useAddMemberBonus,
  useGetMemberSessionHistory,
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
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Plus, Search, Edit2, Trash2, CreditCard, Loader2, Wallet, Power, PowerOff, Gift, History, MonitorSmartphone, ArrowDownCircle, Share2, Copy, Check } from "lucide-react";

const BONUS_MILESTONE = 50000;
const BONUS_PER_MILESTONE = 5000;

function calcBonusPreview(currentTotalTopUp: number, amount: number) {
  const prev = Math.floor(currentTotalTopUp / BONUS_MILESTONE);
  const next = Math.floor((currentTotalTopUp + amount) / BONUS_MILESTONE);
  return (next - prev) * BONUS_PER_MILESTONE;
}

function nextMilestoneInfo(currentTotalTopUp: number) {
  const nextMilestone = (Math.floor(currentTotalTopUp / BONUS_MILESTONE) + 1) * BONUS_MILESTONE;
  const remaining = nextMilestone - currentTotalTopUp;
  return { nextMilestone, remaining };
}

const memberSchema = z.object({
  name: z.string().min(1, "Nama wajib diisi"),
  phone: z.string().min(1, "No. HP wajib diisi"),
  email: z.string().optional(),
  rfidCode: z.string().optional(),
  membershipType: z.enum(["regular", "premium", "vip"]),
  referralCode: z.string().optional(),
});
type MemberForm = z.infer<typeof memberSchema>;

const topUpSchema = z.object({
  amount: z.coerce.number().min(1000, "Minimal Rp 1.000"),
});
type TopUpForm = z.infer<typeof topUpSchema>;

const bonusSchema = z.object({
  amount: z.coerce.number().min(1, "Minimal Rp 1"),
  note: z.string().optional(),
});
type BonusForm = z.infer<typeof bonusSchema>;

const MEMBERSHIP_COLORS: Record<string, string> = {
  regular: "text-blue-400 border-blue-400/30 bg-blue-400/10",
  premium: "text-purple-400 border-purple-400/30 bg-purple-400/10",
  vip: "text-yellow-400 border-yellow-400/30 bg-yellow-400/10",
};

const PRESET_AMOUNTS = [10000, 20000, 50000, 100000, 200000, 500000];

const TYPE_LABEL: Record<string, { label: string; color: string }> = {
  topup: { label: "Top Up", color: "text-green-400 bg-green-400/10 border-green-400/30" },
  manual_bonus: { label: "Bonus Manual", color: "text-yellow-400 bg-yellow-400/10 border-yellow-400/30" },
  bonus: { label: "Bonus Otomatis", color: "text-purple-400 bg-purple-400/10 border-purple-400/30" },
  referral_bonus: { label: "Bonus Referral", color: "text-cyan-400 bg-cyan-400/10 border-cyan-400/30" },
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="ml-1 text-muted-foreground hover:text-primary transition-colors"
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      title="Salin kode referral"
    >
      {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
    </button>
  );
}

export default function Members() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [topUpId, setTopUpId] = useState<number | null>(null);
  const [bonusId, setBonusId] = useState<number | null>(null);
  const [historyId, setHistoryId] = useState<number | null>(null);
  const [historyTab, setHistoryTab] = useState<"topup" | "sessions">("topup");
  const [topUpAmount, setTopUpAmount] = useState(0);

  const { data, isLoading } = useListMembers(
    { search: search || undefined, page, limit: 15 },
    { query: { queryKey: getListMembersQueryKey({ search: search || undefined, page, limit: 15 }) } }
  );

  const { data: historyData, isLoading: historyLoading } = useGetTopupHistory(
    historyId ?? 0,
    { query: { enabled: !!historyId } }
  );

  const { data: sessionHistoryData, isLoading: sessionHistoryLoading } = useGetMemberSessionHistory(
    historyId ?? 0,
    { query: { enabled: !!historyId } }
  );

  const form = useForm<MemberForm>({
    resolver: zodResolver(memberSchema),
    defaultValues: { name: "", phone: "", email: "", rfidCode: "", membershipType: "regular", referralCode: "" },
  });

  const topUpForm = useForm<TopUpForm>({
    resolver: zodResolver(topUpSchema),
    defaultValues: { amount: 0 },
  });

  const bonusForm = useForm<BonusForm>({
    resolver: zodResolver(bonusSchema),
    defaultValues: { amount: 0, note: "" },
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: getListMembersQueryKey() });

  const createMutation = useCreateMember({
    mutation: { onSuccess: () => { invalidate(); toast({ title: "Member berhasil ditambahkan", description: "Akun masih nonaktif — aktifkan secara manual." }); setOpen(false); form.reset(); } },
  });

  const updateMutation = useUpdateMember({
    mutation: { onSuccess: () => { invalidate(); toast({ title: "Member berhasil diperbarui" }); setOpen(false); setEditId(null); form.reset(); } },
  });

  const deleteMutation = useDeleteMember({
    mutation: { onSuccess: () => { invalidate(); toast({ title: "Member berhasil dihapus" }); setDeleteId(null); } },
  });

  const toggleMutation = useToggleMemberStatus({
    mutation: {
      onSuccess: (m) => {
        invalidate();
        const result = m as typeof m & { referralBonusAwarded?: boolean };
        const bonusMsg = result.referralBonusAwarded ? " — Bonus referral telah diberikan ke pemberi referral!" : "";
        toast({ title: `Member ${m.isActive ? "diaktifkan" : "dinonaktifkan"}${bonusMsg}` });
      },
    },
  });

  const topUpMutation = useTopUpMemberBalance({
    mutation: {
      onSuccess: (result) => {
        invalidate();
        const r = result as typeof result & { bonusEarned?: number };
        const bonusMsg = r.bonusEarned ? ` + Bonus Rp ${r.bonusEarned.toLocaleString("id-ID")}!` : "";
        toast({ title: `Top up berhasil${bonusMsg}`, description: `Saldo: ${formatRupiah(Number(r.balance))}` });
        setTopUpId(null);
        setTopUpAmount(0);
        topUpForm.reset();
      },
      onError: (err: unknown) => {
        const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
        toast({ title: "Top up gagal", description: msg, variant: "destructive" });
      },
    },
  });

  const addBonusMutation = useAddMemberBonus({
    mutation: {
      onSuccess: (m) => {
        invalidate();
        toast({ title: `Saldo bonus berhasil ditambah. Bonus: ${formatRupiah(Number(m.bonusBalance))}` });
        setBonusId(null);
        bonusForm.reset();
      },
      onError: (err: unknown) => {
        const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
        toast({ title: "Gagal tambah bonus", description: msg, variant: "destructive" });
      },
    },
  });

  function handleOpen(member?: { id: number; name: string; phone: string; email?: string | null; rfidCode?: string | null; membershipType: string }) {
    if (member) {
      setEditId(member.id);
      form.reset({
        name: member.name, phone: member.phone,
        email: member.email || "", rfidCode: member.rfidCode || "",
        membershipType: member.membershipType as "regular" | "premium" | "vip",
        referralCode: "",
      });
    } else {
      setEditId(null);
      form.reset({ name: "", phone: "", email: "", rfidCode: "", membershipType: "regular", referralCode: "" });
    }
    setOpen(true);
  }

  function onSubmit(values: MemberForm) {
    const payload = {
      name: values.name, phone: values.phone,
      email: values.email || undefined,
      rfidCode: values.rfidCode || undefined,
      membershipType: values.membershipType,
      referralCode: values.referralCode || undefined,
    };
    if (editId) updateMutation.mutate({ id: editId, data: payload });
    else createMutation.mutate({ data: payload });
  }

  function onTopUp(values: TopUpForm) {
    if (!topUpId) return;
    topUpMutation.mutate({ id: topUpId, data: { amount: values.amount } });
  }

  function onAddBonus(values: BonusForm) {
    if (!bonusId) return;
    addBonusMutation.mutate({ id: bonusId, data: { amount: values.amount, note: values.note || undefined } });
  }

  const members = data?.data || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / 15);
  const topUpTarget = members.find(m => m.id === topUpId);
  const bonusTarget = members.find(m => m.id === bonusId);
  const historyTarget = members.find(m => m.id === historyId);

  const bonusPreview = topUpTarget && topUpAmount >= 1000
    ? calcBonusPreview(Number(topUpTarget.totalTopUp ?? 0), topUpAmount)
    : 0;

  const milestoneInfo = topUpTarget
    ? nextMilestoneInfo(Number(topUpTarget.totalTopUp ?? 0))
    : null;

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
          <div className="p-4 space-y-3">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : members.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">Belum ada member ditemukan</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-card-border text-xs text-muted-foreground uppercase tracking-wider">
                  <th className="text-left p-4">Member</th>
                  <th className="text-left p-4">RFID</th>
                  <th className="text-left p-4">Kode Referral</th>
                  <th className="text-left p-4">Tipe</th>
                  <th className="text-right p-4">Saldo</th>
                  <th className="text-right p-4">Saldo Bonus</th>
                  <th className="text-right p-4">Pengeluaran</th>
                  <th className="text-right p-4">Sesi</th>
                  <th className="text-center p-4">Status</th>
                  <th className="text-center p-4">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {members.map(m => {
                  const mExt = m as typeof m & { referralCode?: string | null; referralCount?: number; referredBy?: number | null };
                  return (
                    <tr key={m.id} className="border-b border-card-border last:border-0 hover:bg-accent/20 transition-colors" data-testid={`member-row-${m.id}`}>
                      <td className="p-4">
                        <div className="font-medium text-foreground">{m.name}</div>
                        <div className="text-xs text-muted-foreground">{m.phone}</div>
                        {mExt.referredBy && (
                          <div className="text-xs text-cyan-400 mt-0.5 flex items-center gap-1">
                            <Share2 className="w-2.5 h-2.5" /> Via referral
                          </div>
                        )}
                      </td>
                      <td className="p-4">
                        {m.rfidCode ? (
                          <span className="inline-flex items-center gap-1 text-xs text-primary border border-primary/30 bg-primary/10 px-2 py-1 rounded font-mono">
                            <CreditCard className="w-3 h-3" />{m.rfidCode}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </td>
                      <td className="p-4">
                        {mExt.referralCode ? (
                          <div className="inline-flex items-center gap-1">
                            <span className="text-xs font-mono text-cyan-400 border border-cyan-400/30 bg-cyan-400/10 px-2 py-1 rounded tracking-widest">
                              {mExt.referralCode}
                            </span>
                            <CopyButton text={mExt.referralCode} />
                            {(mExt.referralCount ?? 0) > 0 && (
                              <span className="text-xs text-muted-foreground">×{mExt.referralCount}</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </td>
                      <td className="p-4">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${MEMBERSHIP_COLORS[m.membershipType]}`}>
                          {m.membershipType}
                        </span>
                      </td>
                      <td className="p-4 text-right font-mono font-semibold text-foreground">
                        {formatRupiah(Number(m.balance))}
                      </td>
                      <td className="p-4 text-right font-mono font-semibold text-yellow-400">
                        {Number(m.bonusBalance ?? 0) > 0 ? (
                          <span className="inline-flex items-center gap-1 justify-end">
                            <Gift className="w-3 h-3" />
                            {formatRupiah(Number(m.bonusBalance))}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs font-normal">—</span>
                        )}
                      </td>
                      <td className="p-4 text-right font-mono font-semibold text-red-400">
                        {Number(m.totalSpent ?? 0) > 0 ? (
                          formatRupiah(Number(m.totalSpent))
                        ) : (
                          <span className="text-muted-foreground text-xs font-normal">—</span>
                        )}
                      </td>
                      <td className="p-4 text-right text-foreground">{m.totalSessions}</td>
                      <td className="p-4 text-center">
                        {m.isActive ? (
                          <span className="text-xs font-medium px-2 py-0.5 rounded-full border text-green-400 border-green-400/30 bg-green-400/10">
                            Aktif
                          </span>
                        ) : (
                          <span className="text-xs font-medium px-2 py-0.5 rounded-full border text-orange-400 border-orange-400/30 bg-orange-400/10">
                            Menunggu Aktivasi
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-primary hover:text-primary h-7 px-2"
                            onClick={() => { setTopUpId(m.id); setTopUpAmount(0); topUpForm.reset({ amount: 0 }); }}
                            title="Top Up Saldo"
                            data-testid={`button-topup-${m.id}`}
                          >
                            <Wallet className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-yellow-400 hover:text-yellow-300 h-7 px-2"
                            onClick={() => { setBonusId(m.id); bonusForm.reset({ amount: 0, note: "" }); }}
                            title="Tambah Saldo Bonus"
                            data-testid={`button-bonus-${m.id}`}
                          >
                            <Gift className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-muted-foreground hover:text-foreground h-7 px-2"
                            onClick={() => setHistoryId(m.id)}
                            title="Riwayat Transaksi"
                            data-testid={`button-history-${m.id}`}
                          >
                            <History className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className={`h-7 px-2 ${m.isActive ? "text-red-400 hover:text-red-300" : "text-green-400 hover:text-green-300"}`}
                            onClick={() => toggleMutation.mutate({ id: m.id })}
                            disabled={toggleMutation.isPending}
                            title={m.isActive ? "Nonaktifkan" : "Aktifkan"}
                            data-testid={`button-toggle-${m.id}`}
                          >
                            {m.isActive ? <PowerOff className="w-3.5 h-3.5" /> : <Power className="w-3.5 h-3.5" />}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => handleOpen(m)} title="Edit" data-testid={`button-edit-member-${m.id}`}>
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive h-7 px-2" onClick={() => setDeleteId(m.id)} data-testid={`button-delete-member-${m.id}`}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Sebelumnya</Button>
          <span className="text-sm text-muted-foreground">Halaman {page} dari {totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Berikutnya</Button>
        </div>
      )}

      {/* Add/Edit Member Dialog */}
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
              {editId ? (
                <FormField control={form.control} name="rfidCode" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Kode RFID</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input {...field} className="pl-10 font-mono" placeholder="Kode RFID kartu member" data-testid="input-member-rfid" />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              ) : (
                <FormField control={form.control} name="referralCode" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Kode Referral (opsional)</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Share2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          {...field}
                          className="pl-10 font-mono uppercase tracking-widest"
                          placeholder="Masukkan kode referral member lain"
                          data-testid="input-member-referral"
                          onChange={e => field.onChange(e.target.value.toUpperCase())}
                        />
                      </div>
                    </FormControl>
                    <p className="text-xs text-muted-foreground mt-1">Kode RFID akan dibuat otomatis. Jika ada referral, member lama mendapat bonus setiap kelipatan 5 aktivasi.</p>
                    <FormMessage />
                  </FormItem>
                )} />
              )}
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
              {!editId && (
                <div className="p-3 bg-orange-400/5 border border-orange-400/20 rounded-lg text-xs text-orange-400">
                  <strong>Info:</strong> Kode RFID otomatis dibuat. Member baru nonaktif sampai admin mengaktifkan.
                </div>
              )}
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

      {/* Top Up Dialog */}
      <Dialog open={!!topUpId} onOpenChange={() => { setTopUpId(null); setTopUpAmount(0); topUpForm.reset(); }}>
        <DialogContent className="bg-card border-card-border">
          <DialogHeader>
            <DialogTitle>Top Up Saldo Member</DialogTitle>
          </DialogHeader>
          {topUpTarget && (
            <div className="p-3 bg-accent/30 rounded-lg text-sm space-y-1.5 mb-2">
              <div className="flex justify-between"><span className="text-muted-foreground">Member:</span><span className="text-foreground font-medium">{topUpTarget.name}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Saldo saat ini:</span><span className="text-primary font-bold">{formatRupiah(Number(topUpTarget.balance))}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Saldo Bonus:</span><span className="text-yellow-400 font-bold flex items-center gap-1"><Gift className="w-3 h-3" />{formatRupiah(Number(topUpTarget.bonusBalance ?? 0))}</span></div>
              {milestoneInfo && (
                <div className="flex justify-between text-xs border-t border-card-border pt-1.5 mt-1">
                  <span className="text-muted-foreground">Total top up:</span>
                  <span className="text-foreground">{formatRupiah(Number(topUpTarget.totalTopUp ?? 0))}</span>
                </div>
              )}
            </div>
          )}

          {milestoneInfo && milestoneInfo.remaining > 0 && topUpAmount < milestoneInfo.remaining && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-yellow-400/5 border border-yellow-400/20 text-xs text-yellow-400 mb-1">
              <Gift className="w-3.5 h-3.5 shrink-0" />
              <span>Top up <strong>{formatRupiah(milestoneInfo.remaining)}</strong> lagi untuk dapat bonus <strong>{formatRupiah(BONUS_PER_MILESTONE)}</strong></span>
            </div>
          )}

          {bonusPreview > 0 && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-green-400/10 border border-green-400/30 text-xs text-green-400 mb-1">
              <Gift className="w-3.5 h-3.5 shrink-0" />
              <span>Top up ini akan memberikan bonus <strong>{formatRupiah(bonusPreview)}</strong>!</span>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 mb-2">
            {PRESET_AMOUNTS.map(amt => (
              <Button
                key={amt}
                type="button"
                variant="outline"
                size="sm"
                className="text-xs"
                onClick={() => { topUpForm.setValue("amount", amt); setTopUpAmount(amt); }}
              >
                {formatRupiah(amt)}
              </Button>
            ))}
          </div>
          <Form {...topUpForm}>
            <form onSubmit={topUpForm.handleSubmit(onTopUp)} className="space-y-4">
              <FormField control={topUpForm.control} name="amount" render={({ field }) => (
                <FormItem>
                  <FormLabel>Nominal Top Up (Rp)</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="number"
                      min={1000}
                      step={1000}
                      data-testid="input-topup-amount"
                      onChange={e => { field.onChange(e); setTopUpAmount(Number(e.target.value)); }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => { setTopUpId(null); setTopUpAmount(0); topUpForm.reset(); }}>Batal</Button>
                <Button type="submit" disabled={topUpMutation.isPending} data-testid="button-confirm-topup">
                  {topUpMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  <Wallet className="w-4 h-4 mr-2" />
                  Top Up Saldo
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Add Bonus Dialog */}
      <Dialog open={!!bonusId} onOpenChange={() => { setBonusId(null); bonusForm.reset(); }}>
        <DialogContent className="bg-card border-card-border">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gift className="w-5 h-5 text-yellow-400" />
              Tambah Saldo Bonus
            </DialogTitle>
          </DialogHeader>
          {bonusTarget && (
            <div className="p-3 bg-accent/30 rounded-lg text-sm space-y-1.5 mb-2">
              <div className="flex justify-between"><span className="text-muted-foreground">Member:</span><span className="text-foreground font-medium">{bonusTarget.name}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Saldo Bonus saat ini:</span><span className="text-yellow-400 font-bold">{formatRupiah(Number(bonusTarget.bonusBalance ?? 0))}</span></div>
            </div>
          )}
          <div className="p-2.5 rounded-lg bg-yellow-400/5 border border-yellow-400/20 text-xs text-yellow-400 mb-2">
            <Gift className="w-3.5 h-3.5 inline mr-1.5" />
            Saldo bonus diberikan sebagai hadiah dan dapat digunakan untuk membayar sesi bermain.
          </div>
          <Form {...bonusForm}>
            <form onSubmit={bonusForm.handleSubmit(onAddBonus)} className="space-y-4">
              <FormField control={bonusForm.control} name="amount" render={({ field }) => (
                <FormItem>
                  <FormLabel>Nominal Bonus (Rp)</FormLabel>
                  <FormControl><Input {...field} type="number" min={1} step={1000} data-testid="input-bonus-amount" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={bonusForm.control} name="note" render={({ field }) => (
                <FormItem>
                  <FormLabel>Catatan (opsional)</FormLabel>
                  <FormControl><Input {...field} placeholder="Misal: hadiah ulang tahun" data-testid="input-bonus-note" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => { setBonusId(null); bonusForm.reset(); }}>Batal</Button>
                <Button type="submit" disabled={addBonusMutation.isPending} className="bg-yellow-500 hover:bg-yellow-600 text-black" data-testid="button-confirm-bonus">
                  {addBonusMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  <Gift className="w-4 h-4 mr-2" />
                  Tambah Bonus
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* History Dialog (Top-Up + Session Deductions) */}
      <Dialog open={!!historyId} onOpenChange={() => { setHistoryId(null); setHistoryTab("topup"); }}>
        <DialogContent className="bg-card border-card-border max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="w-5 h-5" />
              Riwayat Transaksi — {historyTarget?.name}
            </DialogTitle>
          </DialogHeader>

          {/* Tabs */}
          <div className="flex gap-1 p-1 bg-accent/30 rounded-lg">
            <button
              onClick={() => setHistoryTab("topup")}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                historyTab === "topup"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              Top Up & Bonus
            </button>
            <button
              onClick={() => setHistoryTab("sessions")}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                historyTab === "sessions"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ArrowDownCircle className="w-3.5 h-3.5" />
              Penggunaan Saldo
            </button>
          </div>

          {/* Top-Up Tab */}
          {historyTab === "topup" && (
            <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
              {historyLoading ? (
                <div className="space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
              ) : !historyData?.data?.length ? (
                <div className="py-10 text-center text-muted-foreground text-sm">Belum ada riwayat top up</div>
              ) : (
                historyData.data.map(h => {
                  const typeInfo = TYPE_LABEL[h.type] || { label: h.type, color: "text-foreground bg-accent border-card-border" };
                  return (
                    <div key={h.id} className="flex items-start justify-between p-3 rounded-lg bg-accent/20 border border-card-border gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${typeInfo.color}`}>{typeInfo.label}</span>
                          {h.note && <span className="text-xs text-muted-foreground truncate">· {h.note}</span>}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {h.employeeName && <span>{h.employeeName} · </span>}
                          {new Date(h.createdAt).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        {h.amount > 0 && (
                          <div className="text-sm font-semibold text-green-400">+{formatRupiah(h.amount)}</div>
                        )}
                        {h.bonusAmount > 0 && (
                          <div className="text-xs text-yellow-400 font-medium flex items-center gap-1 justify-end">
                            <Gift className="w-3 h-3" />+{formatRupiah(h.bonusAmount)}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Session Deduction Tab */}
          {historyTab === "sessions" && (
            <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
              {sessionHistoryLoading ? (
                <div className="space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
              ) : !sessionHistoryData?.data?.length ? (
                <div className="py-10 text-center text-muted-foreground text-sm">Belum ada riwayat penggunaan saldo</div>
              ) : (
                sessionHistoryData.data.map(s => {
                  const isSaldo = s.paymentMethod === "saldo";
                  const isBonusSaldo = s.paymentMethod === "bonus_saldo";
                  return (
                    <div key={s.id} className="flex items-start justify-between p-3 rounded-lg bg-accent/20 border border-card-border gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <MonitorSmartphone className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span className="text-sm font-medium text-foreground truncate">{s.psUnitName}</span>
                          <span className="text-xs text-muted-foreground border border-card-border px-1.5 py-0.5 rounded">{s.psType}</span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {s.employeeName} · {new Date(s.startTime).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs text-muted-foreground">{s.durationMinutes ?? 0} menit</span>
                          {(isSaldo || isBonusSaldo) ? (
                            <span className="text-xs px-1.5 py-0.5 rounded-full border text-cyan-400 border-cyan-400/30 bg-cyan-400/10">
                              {isBonusSaldo ? "Saldo Bonus" : "Saldo"}
                            </span>
                          ) : s.paymentMethod ? (
                            <span className="text-xs px-1.5 py-0.5 rounded-full border text-muted-foreground border-card-border capitalize">
                              {s.paymentMethod}
                            </span>
                          ) : null}
                          <span className={`text-xs px-1.5 py-0.5 rounded-full border ${
                            s.status === "completed"
                              ? "text-green-400 border-green-400/30 bg-green-400/10"
                              : "text-yellow-400 border-yellow-400/30 bg-yellow-400/10"
                          }`}>{s.status === "completed" ? "Selesai" : s.status}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        {s.amount !== null && (
                          <div className={`text-sm font-semibold ${isSaldo || isBonusSaldo ? "text-red-400" : "text-foreground"}`}>
                            {isSaldo || isBonusSaldo ? "-" : ""}{formatRupiah(s.amount)}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => { setHistoryId(null); setHistoryTab("topup"); }}>Tutup</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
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
