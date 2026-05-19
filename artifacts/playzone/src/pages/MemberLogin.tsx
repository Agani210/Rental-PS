import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMemberLogin } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2, User, ArrowLeft } from "lucide-react";

const schema = z.object({
  phone: z.string().min(1, "Nomor HP wajib diisi"),
  pin: z.string().min(4, "PIN minimal 4 digit").max(8, "PIN maksimal 8 digit"),
});

type FormValues = z.infer<typeof schema>;

export default function MemberLogin() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { phone: "", pin: "" },
  });

  const loginMutation = useMemberLogin({
    mutation: {
      onSuccess: (data) => {
        localStorage.setItem("member_token", data.token);
        setLocation("/member-portal");
      },
      onError: (err: any) => {
        const msg = err?.response?.data?.error || "Nomor HP atau PIN salah";
        toast({ title: "Login gagal", description: msg, variant: "destructive" });
      },
    },
  });

  function onSubmit(values: FormValues) {
    loginMutation.mutate(values);
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center p-6 relative"
      style={{
        backgroundImage: "url('/spawn-arena-bg.png')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
      }}
    >
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-xl bg-primary/10 border border-primary/30 mb-4">
            <User className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-3xl font-bold text-primary tracking-widest uppercase">SPAWN ARENA</h1>
          <p className="text-muted-foreground mt-2 text-sm">Portal Member</p>
        </div>

        <div className="bg-card border border-card-border rounded-2xl p-8 shadow-xl">
          <h2 className="text-xl font-bold text-foreground mb-1">Login Member</h2>
          <p className="text-xs text-muted-foreground mb-6">
            Gunakan nomor HP yang terdaftar dan PIN kamu (default: 1234)
          </p>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nomor HP</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="Contoh: 08123456789"
                        className="bg-background"
                        inputMode="tel"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="pin"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>PIN</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="password"
                        placeholder="Masukkan PIN"
                        className="bg-background"
                        inputMode="numeric"
                        maxLength={8}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                className="w-full"
                disabled={loginMutation.isPending}
              >
                {loginMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Masuk
              </Button>
            </form>
          </Form>
        </div>

        <div className="text-center mt-6 flex flex-col gap-2">
          <button
            onClick={() => setLocation("/login")}
            className="text-muted-foreground hover:text-primary text-sm transition-colors inline-flex items-center gap-1 justify-center"
          >
            <ArrowLeft className="w-3 h-3" />
            Login Staff
          </button>
          <button
            onClick={() => setLocation("/")}
            className="text-muted-foreground hover:text-primary text-sm transition-colors"
          >
            Lihat Papan Ketersediaan
          </button>
        </div>
      </div>
    </div>
  );
}
