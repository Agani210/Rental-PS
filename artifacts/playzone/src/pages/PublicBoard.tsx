import {
  useGetPsAvailability, getGetPsAvailabilityQueryKey,
  useGetActiveSessions, getGetActiveSessionsQueryKey,
  useListMembers, getListMembersQueryKey,
  useToggleMemberStatus, useTopUpMemberBalance, useRegisterMember,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatRupiah } from "@/lib/format";
import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { LogIn, UserPlus, LogOut, LayoutDashboard, Wallet, PowerOff, Power, Search, Loader2, CreditCard, ChevronDown, ChevronUp, Shield } from "lucide-react";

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

const registerSchema = z.object({
  name: z.string().min(1, "Nama wajib diisi"),
  phone: z.string().min(1, "No. HP wajib diisi"),
  email: z.string().optional(),
  rfidCode: z.string().optional(),
  membershipType: z.enum(["regular", "premium", "vip"]),
});
type RegisterForm = z.infer<typeof registerSchema>;

const topUpSchema = z.object({
  amount: z.coerce.number().min(1000, "Minimal Rp 1.000"),
});
type TopUpForm = z.infer<typeof topUpSchema>;

const PRESET_AMOUNTS = [10000, 20000, 50000, 100000, 200000, 500000];
const MEMBERSHIP_COLORS: Record<string, string> = {
  regular: "text-blue-400 border-blue-400/30 bg-blue-400/10",
  premium: "text-purple-400 border-purple-400/30 bg-purple-400/10",
  vip: "text-yellow-400 border-yellow-400/30 bg-yellow-400/10",
};

export default function PublicBoard() {
  const [tick, setTick] = useState(0);
  const [, setLocation] = useLocation();
  const { user, logout } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();

  // Panels state
  const [memberPanelOpen, setMemberPanelOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [topUpMemberId, setTopUpMemberId] = useState<number | null>(null);
  const [memberSearch, setMemberSearch] = useState("");

  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const { data: availability } = useGetPsAvailability({
    query: { queryKey: getGetPsAvailabilityQueryKey(), refetchInterval: 5000 },
  });

  const { data: activeSessions } = useGetActiveSessions({
    query: { queryKey: getGetActiveSessionsQueryKey(), refetchInterval: 10000 },
  });

  const { data: membersData, isLoading: membersLoading } = useListMembers(
    { search: memberSearch || undefined, limit: 10 },
    { query: { queryKey: getListMembersQueryKey({ search: memberSearch || undefined, limit: 10 }), enabled: !!user && memberPanelOpen } }
  );

  const toggleMutation = useToggleMemberStatus({
    mutation: {
      onSuccess: (m) => {
        qc.invalidateQueries({ queryKey: getListMembersQueryKey() });
        toast({ title: `Member ${m.isActive ? "diaktifkan" : "dinonaktifkan"}` });
      },
    },
  });

  const topUpMutation = useTopUpMemberBalance({
    mutation: {
      onSuccess: (m) => {
        qc.invalidateQueries({ queryKey: getListMembersQueryKey() });
        toast({ title: `Saldo berhasil ditambah. Saldo: ${formatRupiah(m.balance as unknown as number)}` });
        setTopUpMemberId(null);
        topUpForm.reset({ amount: 0 });
      },
    },
  });

  const registerMutation = useRegisterMember({
    mutation: {
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: getListMembersQueryKey() });
        toast({ title: "Registrasi berhasil! Selamat bergabung." });
        setRegisterOpen(false);
        registerForm.reset();
      },
      onError: (err: unknown) => {
        const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
        toast({ title: "Registrasi gagal", description: msg || "Terjadi kesalahan", variant: "destructive" });
      },
    },
  });

  const registerForm = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", phone: "", email: "", rfidCode: "", membershipType: "regular" },
  });

  const topUpForm = useForm<TopUpForm>({
    resolver: zodResolver(topUpSchema),
    defaultValues: { amount: 0 },
  });

  function onRegister(values: RegisterForm) {
    registerMutation.mutate({
      data: {
        name: values.name,
        phone: values.phone,
        email: values.email || undefined,
        rfidCode: values.rfidCode || undefined,
        membershipType: values.membershipType,
      },
    });
  }

  function onTopUp(values: TopUpForm) {
    if (!topUpMemberId) return;
    topUpMutation.mutate({ id: topUpMemberId, data: { amount: values.amount } });
  }

  const topUpTarget = membersData?.data.find(m => m.id === topUpMemberId);
  const activeMap = new Map((activeSessions || []).map(s => [s.psUnitId, s]));

  return (
    <div
      className="min-h-screen text-foreground relative"
      style={{
        fontFamily: "monospace",
        backgroundImage: "url('/spawn-arena-bg.png')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        backgroundAttachment: "fixed",
      }}
    >
      <div className="absolute inset-0 bg-black/75 pointer-events-none" />
      <div className="relative z-10">
      {/* ─── Header ─── */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded bg-primary flex items-center justify-center">
            <span className="text-background font-bold text-lg">SA</span>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-primary tracking-widest uppercase">SPAWN ARENA</h1>
            <p className="text-muted-foreground text-xs tracking-wider">Rental PlayStation Center</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right mr-2">
            <div className="text-primary font-mono text-xl font-bold">
              {new Date().toLocaleTimeString("id-ID")}
            </div>
            <div className="text-muted-foreground text-xs">
              {new Date().toLocaleDateString("id-ID", { weekday: "short", year: "numeric", month: "short", day: "numeric" })}
            </div>
          </div>

          {/* Register button always visible */}
          <Button variant="outline" size="sm" onClick={() => setRegisterOpen(true)} data-testid="button-register">
            <UserPlus className="w-4 h-4 mr-1.5" />
            Daftar Member
          </Button>

          {user ? (
            <div className="flex items-center gap-2">
              {/* Member management toggle */}
              <Button
                size="sm"
                variant={memberPanelOpen ? "default" : "outline"}
                onClick={() => setMemberPanelOpen(v => !v)}
                data-testid="button-member-panel"
              >
                <Shield className="w-4 h-4 mr-1.5" />
                Panel {user.role === "admin" ? "Admin" : "Staff"}
                {memberPanelOpen ? <ChevronUp className="w-3 h-3 ml-1" /> : <ChevronDown className="w-3 h-3 ml-1" />}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setLocation("/dashboard")} data-testid="button-dashboard">
                <LayoutDashboard className="w-4 h-4 mr-1.5" />
                Dashboard
              </Button>
              <Button size="sm" variant="ghost" onClick={() => logout()} data-testid="button-logout">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          ) : (
            <Button size="sm" onClick={() => setLocation("/login")} data-testid="button-login">
              <LogIn className="w-4 h-4 mr-1.5" />
              Login
            </Button>
          )}
        </div>
      </div>

      {/* ─── Staff/Admin Member Management Panel ─── */}
      {user && memberPanelOpen && (
        <div className="bg-card border-b border-card-border px-6 py-5" data-testid="member-management-panel">
          <div className="max-w-5xl mx-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-bold text-foreground text-lg">Manajemen Member</h2>
                <p className="text-xs text-muted-foreground">
                  Login sebagai <span className="text-primary font-medium">{user.name}</span>
                  {" · "}
                  <span className="capitalize">{user.role}</span>
                </p>
              </div>
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Cari nama / no. HP..."
                  className="pl-9 text-sm bg-background"
                  value={memberSearch}
                  onChange={e => setMemberSearch(e.target.value)}
                  data-testid="panel-search-member"
                />
              </div>
            </div>

            {membersLoading ? (
              <div className="text-center py-6 text-muted-foreground text-sm">Memuat data member...</div>
            ) : (membersData?.data || []).length === 0 ? (
              <div className="text-center py-6 text-muted-foreground text-sm">Tidak ada member ditemukan</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-muted-foreground uppercase tracking-wider border-b border-card-border">
                      <th className="text-left py-2 pr-4">Member</th>
                      <th className="text-left py-2 pr-4">Tipe</th>
                      <th className="text-right py-2 pr-4">Saldo</th>
                      <th className="text-center py-2 pr-4">Status</th>
                      <th className="text-center py-2">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(membersData?.data || []).map(m => (
                      <tr key={m.id} className="border-b border-card-border/50 last:border-0" data-testid={`panel-member-row-${m.id}`}>
                        <td className="py-2.5 pr-4">
                          <div className="font-medium text-foreground">{m.name}</div>
                          <div className="text-xs text-muted-foreground">{m.phone}</div>
                        </td>
                        <td className="py-2.5 pr-4">
                          <span className={`text-xs px-2 py-0.5 rounded-full border capitalize ${MEMBERSHIP_COLORS[m.membershipType]}`}>
                            {m.membershipType}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 text-right font-mono font-semibold text-foreground">
                          {formatRupiah(m.balance as unknown as number)}
                        </td>
                        <td className="py-2.5 pr-4 text-center">
                          <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${
                            m.isActive
                              ? "text-green-400 border-green-400/30 bg-green-400/10"
                              : "text-red-400 border-red-400/30 bg-red-400/10"
                          }`}>
                            {m.isActive ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>
                        <td className="py-2.5">
                          <div className="flex items-center justify-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-xs h-7 px-2"
                              onClick={() => { setTopUpMemberId(m.id); topUpForm.reset({ amount: 0 }); }}
                              data-testid={`button-topup-${m.id}`}
                            >
                              <Wallet className="w-3 h-3 mr-1" />
                              Top Up
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className={`text-xs h-7 px-2 ${m.isActive ? "text-red-400 border-red-400/30 hover:bg-red-400/10" : "text-green-400 border-green-400/30 hover:bg-green-400/10"}`}
                              disabled={toggleMutation.isPending}
                              onClick={() => toggleMutation.mutate({ id: m.id })}
                              data-testid={`button-toggle-${m.id}`}
                            >
                              {m.isActive ? <PowerOff className="w-3 h-3 mr-1" /> : <Power className="w-3 h-3 mr-1" />}
                              {m.isActive ? "Nonaktifkan" : "Aktifkan"}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {(membersData?.total || 0) > 10 && (
              <p className="text-xs text-muted-foreground mt-3 text-right">
                Menampilkan 10 dari {membersData?.total} member. Buka <button onClick={() => setLocation("/members")} className="text-primary underline">halaman Member</button> untuk lihat semua.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ─── Main Content ─── */}
      <div className="px-6 py-6">
        {/* Availability Summary */}
        {availability && (
          <div className="grid grid-cols-3 gap-4 mb-6 max-w-2xl">
            <div className="bg-card border border-card-border rounded-lg p-4 text-center">
              <div className="text-4xl font-bold text-green-400">{availability.available}</div>
              <div className="text-muted-foreground text-xs mt-1 uppercase tracking-wider">Tersedia</div>
            </div>
            <div className="bg-card border border-card-border rounded-lg p-4 text-center">
              <div className="text-4xl font-bold text-red-400">{availability.occupied}</div>
              <div className="text-muted-foreground text-xs mt-1 uppercase tracking-wider">Terpakai</div>
            </div>
            <div className="bg-card border border-card-border rounded-lg p-4 text-center">
              <div className="text-4xl font-bold text-yellow-400">{availability.maintenance}</div>
              <div className="text-muted-foreground text-xs mt-1 uppercase tracking-wider">Maintenance</div>
            </div>
          </div>
        )}

        {/* PS Units Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 mb-8">
          {(availability?.units || []).map(unit => {
            const session = activeMap.get(unit.id);
            const borderColor =
              unit.status === "available" ? "border-green-400 shadow-green-400/20" :
              unit.status === "occupied" ? "border-red-400 shadow-red-400/20" :
              "border-yellow-400 shadow-yellow-400/20";
            const bgColor =
              unit.status === "available" ? "bg-green-400/5" :
              unit.status === "occupied" ? "bg-red-400/5" :
              "bg-yellow-400/5";
            const statusText =
              unit.status === "available" ? "text-green-400" :
              unit.status === "occupied" ? "text-red-400" :
              "text-yellow-400";
            const statusLabel =
              unit.status === "available" ? "TERSEDIA" :
              unit.status === "occupied" ? "DIPAKAI" : "MAINTENANCE";

            return (
              <div key={unit.id} className={`bg-card border-2 rounded-xl p-4 shadow-lg ${borderColor} ${bgColor}`} data-testid={`ps-unit-card-${unit.id}`}>
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <div className="font-bold text-foreground leading-tight">{unit.name}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{unit.psType}</div>
                  </div>
                  <span className={`text-xs font-bold px-1.5 py-0.5 rounded border ${statusText} border-current`}>
                    {statusLabel}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground mb-2">{formatRupiah(unit.hourlyRate)}/jam</div>

                {unit.status === "occupied" && session && (
                  <div className="mt-2 pt-2 border-t border-card-border space-y-0.5">
                    <div className="text-xs text-muted-foreground truncate">{session.memberName || session.guestName || "Tamu"}</div>
                    <div className="text-primary font-mono font-bold text-base">{elapsed(session.startTime)}</div>
                    {session.plannedDurationMinutes ? (() => {
                      const rem = remaining(session.startTime, session.plannedDurationMinutes);
                      return (
                        <div className={`text-xs font-mono font-semibold ${rem === "HABIS" ? "text-red-400 animate-pulse" : "text-yellow-400"}`}>
                          {rem === "HABIS" ? "⏰ WAKTU HABIS" : `sisa ${rem}`}
                        </div>
                      );
                    })() : null}
                    <div className="text-red-300 text-sm font-semibold">{formatRupiah(session.currentAmount)}</div>
                  </div>
                )}

                {unit.status === "available" && (
                  <div className="mt-2 pt-2 border-t border-card-border flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                    <span className="text-green-400 text-xs">Siap digunakan</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Active Billing Table */}
        {(activeSessions || []).length > 0 && (
          <div>
            <h2 className="text-lg font-bold text-foreground mb-3 uppercase tracking-wider">Billing Aktif</h2>
            <div className="bg-card border border-card-border rounded-xl overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-card-border text-muted-foreground text-xs uppercase tracking-wider">
                    <th className="text-left p-3">Unit</th>
                    <th className="text-left p-3">Pemain</th>
                    <th className="text-left p-3">Mulai</th>
                    <th className="text-right p-3">Berjalan</th>
                    <th className="text-right p-3">Sisa Waktu</th>
                    <th className="text-right p-3">Tagihan</th>
                  </tr>
                </thead>
                <tbody>
                  {(activeSessions || []).map(session => {
                    const rem = remaining(session.startTime, session.plannedDurationMinutes);
                    return (
                      <tr key={session.id} className="border-b border-card-border last:border-0">
                        <td className="p-3">
                          <div className="font-medium text-foreground text-sm">{session.psUnitName}</div>
                          <div className="text-xs text-muted-foreground">{session.psType}</div>
                        </td>
                        <td className="p-3 text-foreground text-sm">{session.memberName || session.guestName || "Tamu"}</td>
                        <td className="p-3 text-muted-foreground text-sm">{new Date(session.startTime).toLocaleTimeString("id-ID")}</td>
                        <td className="p-3 text-right">
                          <span className="font-mono text-primary font-bold">{elapsed(session.startTime)}</span>
                        </td>
                        <td className="p-3 text-right">
                          {rem ? (
                            <span className={`font-mono font-bold ${rem === "HABIS" ? "text-red-400 animate-pulse" : "text-yellow-400"}`}>
                              {rem === "HABIS" ? "⏰ HABIS" : rem}
                            </span>
                          ) : (
                            <span className="text-muted-foreground text-xs">—</span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <span className="text-red-300 font-bold">{formatRupiah(session.currentAmount)}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="mt-6 text-center text-muted-foreground text-xs tracking-wider">
          Tampilan diperbarui otomatis setiap 5 detik
        </div>
      </div>

      {/* ─── Register Member Dialog ─── */}
      <Dialog open={registerOpen} onOpenChange={setRegisterOpen}>
        <DialogContent className="bg-card border-card-border">
          <DialogHeader>
            <DialogTitle>Daftar Member Baru</DialogTitle>
          </DialogHeader>
          <Form {...registerForm}>
            <form onSubmit={registerForm.handleSubmit(onRegister)} className="space-y-4">
              <FormField control={registerForm.control} name="name" render={({ field }) => (
                <FormItem><FormLabel>Nama Lengkap</FormLabel><FormControl><Input {...field} placeholder="Masukkan nama lengkap" data-testid="register-name" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={registerForm.control} name="phone" render={({ field }) => (
                <FormItem><FormLabel>No. HP</FormLabel><FormControl><Input {...field} placeholder="08xx-xxxx-xxxx" data-testid="register-phone" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={registerForm.control} name="email" render={({ field }) => (
                <FormItem><FormLabel>Email (opsional)</FormLabel><FormControl><Input {...field} type="email" placeholder="email@contoh.com" data-testid="register-email" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={registerForm.control} name="rfidCode" render={({ field }) => (
                <FormItem>
                  <FormLabel>Kode RFID (opsional)</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input {...field} className="pl-10 font-mono" placeholder="Scan kartu RFID..." data-testid="register-rfid" />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={registerForm.control} name="membershipType" render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipe Membership</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger data-testid="register-type"><SelectValue /></SelectTrigger></FormControl>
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
                <Button type="button" variant="outline" onClick={() => setRegisterOpen(false)}>Batal</Button>
                <Button type="submit" disabled={registerMutation.isPending} data-testid="button-confirm-register">
                  {registerMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  <UserPlus className="w-4 h-4 mr-2" />
                  Daftar Sekarang
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* ─── Top Up Dialog ─── */}
      <Dialog open={!!topUpMemberId} onOpenChange={() => { setTopUpMemberId(null); topUpForm.reset(); }}>
        <DialogContent className="bg-card border-card-border">
          <DialogHeader>
            <DialogTitle>Top Up Saldo Member</DialogTitle>
          </DialogHeader>
          {topUpTarget && (
            <div className="p-3 bg-accent/30 rounded-lg text-sm space-y-1 mb-2">
              <div className="flex justify-between"><span className="text-muted-foreground">Member:</span><span className="text-foreground font-medium">{topUpTarget.name}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Saldo saat ini:</span><span className="text-primary font-bold">{formatRupiah(topUpTarget.balance as unknown as number)}</span></div>
            </div>
          )}
          {/* Preset amounts */}
          <div className="grid grid-cols-3 gap-2 mb-3">
            {PRESET_AMOUNTS.map(amt => (
              <Button
                key={amt}
                type="button"
                variant="outline"
                size="sm"
                className="text-xs"
                onClick={() => topUpForm.setValue("amount", amt)}
                data-testid={`preset-${amt}`}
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
                    <Input {...field} type="number" min={1000} step={1000} data-testid="input-topup-amount" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => { setTopUpMemberId(null); topUpForm.reset(); }}>Batal</Button>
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
      </div>
    </div>
  );
}
