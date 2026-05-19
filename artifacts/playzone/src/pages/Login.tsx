import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLogin } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Gamepad2 } from "lucide-react";

const loginSchema = z.object({
  username: z.string().min(1, "Username wajib diisi"),
  password: z.string().min(1, "Password wajib diisi"),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function Login() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" },
  });

  const loginMutation = useLogin({
    mutation: {
      onSuccess: (data) => {
        localStorage.setItem("auth_token", data.token);
        window.location.href = "/dashboard";
      },
      onError: () => {
        toast({ title: "Login gagal", description: "Username atau password salah", variant: "destructive" });
      },
    },
  });

  function onSubmit(values: LoginForm) {
    loginMutation.mutate({ data: values });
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
      {/* Dark overlay */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      <div className="w-full max-w-md relative z-10">
        {/* Logo */}
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-primary tracking-widest uppercase drop-shadow-lg">SPAWN ARENA</h1>
          <p className="text-muted-foreground mt-2 text-sm">Sistem Manajemen Rental PS</p>
        </div>

        <div className="bg-card border border-card-border rounded-2xl p-8 shadow-xl">
          <h2 className="text-xl font-bold text-foreground mb-6">Masuk ke Sistem</h2>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Username</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="Masukkan username"
                        data-testid="input-username"
                        className="bg-background"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="password"
                        placeholder="Masukkan password"
                        data-testid="input-password"
                        className="bg-background"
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
                data-testid="button-submit"
              >
                {loginMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Masuk
              </Button>
            </form>
          </Form>

          <div className="mt-6 pt-6 border-t border-card-border">
            <p className="text-xs text-muted-foreground text-center">Member login menggunakan kartu RFID di mesin kasir</p>
          </div>
        </div>

        <div className="text-center mt-6 flex flex-col gap-2">
          <button
            onClick={() => setLocation("/member-login")}
            className="text-primary hover:text-primary/80 text-sm font-medium transition-colors"
          >
            Login sebagai Member
          </button>
          <button
            onClick={() => setLocation("/")}
            className="text-muted-foreground hover:text-primary text-sm transition-colors"
            data-testid="link-public-board"
          >
            Lihat Papan Ketersediaan
          </button>
        </div>
      </div>
    </div>
  );
}
