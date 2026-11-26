import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Workshop } from "@workspace/api-client-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";

export type AuthUser = {
  id: number;
  authUserId: string;
  name: string;
  email: string;
  role: string;
  phone?: string | null;
  emailVerified: boolean;
  workshopId: number | null;
  workshop: Workshop | null;
};

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  setUser: (user: AuthUser | null) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (
    name: string,
    email: string,
    password: string,
    role?: string,
  ) => Promise<{ devVerifyLink?: string; needsEmailConfirmation?: boolean }>;
  googleLogin: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function loadProfile(
  authUserId: string,
  email: string | undefined,
): Promise<AuthUser | null> {
  // public.users row is auto-created by the handle_new_user trigger on signup.
  const [{ data: row }, { data: roleRows }] = await Promise.all([
    supabase
      .from("users")
      .select("id, name, email, phone, email_verified, workshop_id, auth_user_id")
      .eq("auth_user_id", authUserId)
      .maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", authUserId),
  ]);
  const roles = (roleRows ?? []).map((r: { role: string }) => r.role);
  const role = roles.includes("admin") ? "admin" : roles.includes("owner") ? "owner" : "user";

  if (!row) {
    // Fallback shell when the row hasn't propagated yet — caller can retry.
    return {
      id: 0,
      authUserId,
      name: email?.split("@")[0] ?? "Usuário",
      email: email ?? "",
      role,
      phone: null,
      emailVerified: false,
      workshopId: null,
      workshop: null,
    };
  }

  let workshop: Workshop | null = null;
  if (row.workshop_id) {
    const { data: w } = await supabase
      .from("workshops")
      .select("*")
      .eq("id", row.workshop_id)
      .maybeSingle();
    if (w) {
      workshop = {
        id: w.id,
        name: w.name,
        slug: w.slug,
        description: w.description,
        city: w.city,
        state: w.state,
        neighborhood: w.neighborhood,
        address: w.address,
        zipCode: w.zip_code,
        lat: w.lat,
        lng: w.lng,
        phone: w.phone,
        whatsapp: w.whatsapp,
        instagram: w.instagram,
        website: w.website,
        logoUrl: w.logo_url,
        bannerUrl: w.banner_url,
        verified: w.verified,
        plan: w.plan,
        avgRating: w.avg_rating ?? 0,
        reviewCount: w.review_count ?? 0,
        viewCount: w.view_count ?? 0,
        whatsappClickCount: w.whatsapp_click_count ?? 0,
        pendingReview: w.pending_review ?? false,
        serviceTypes: w.service_types ?? [],
        brands: w.brands ?? [],
        openingHours: w.opening_hours,
        providerType: w.provider_type,
        createdAt: w.created_at,
      };
    }
  }

  return {
    id: row.id,
    authUserId: row.auth_user_id ?? authUserId,
    name: row.name,
    email: row.email,
    role,
    phone: row.phone,
    emailVerified: row.email_verified,
    workshopId: row.workshop_id,
    workshop,
  };
}

// Push permission no longer mandatory at login. It is requested
// opportunistically by `registerPushAfterAuth` and individual UI flows.

function registerPushAfterAuth(authUserId: string): void {
  // Uma única tentativa após login; o serviço tem dedupe e lida com token pendente.
  window.setTimeout(() => {
    import("@/lib/native/push")
      .then((m) => m.registerNativePush(authUserId))
      .catch((e) => console.warn("[auth] registerNativePush import failed", e));
  }, 500);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    let pushTriedFor: string | null = null;
    const tryRegisterPush = (uid: string) => {
      if (pushTriedFor === uid) return;
      pushTriedFor = uid;
      registerPushAfterAuth(uid);
    };

    const RESET_PATH = "/garagem/resetar-senha";
    const goToReset = () => {
      if (window.location.pathname !== RESET_PATH) {
        // Preserva hash/query (tokens) para a página de redefinição
        window.location.replace(`${RESET_PATH}${window.location.search}${window.location.hash}`);
      }
    };
    // Link de recuperação antigo redireciona para a home com #type=recovery —
    // captura em QUALQUER página e leva para a troca de senha obrigatória.
    if (
      window.location.hash.includes("type=recovery") ||
      (window.location.search.includes("type=recovery") && window.location.search.includes("token_hash"))
    ) {
      goToReset();
    }

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      void import("@/lib/native/car-session").then((m) => m.syncCarSession(event === "PASSWORD_RECOVERY" ? null : session?.access_token ?? null));
      if (event === "PASSWORD_RECOVERY") {
        // Sessão temporária de recuperação: força a tela de nova senha,
        // nunca deixa o usuário "entrar logado" pela home.
        goToReset();
        return;
      }
      if (!session?.user) {
        setUser(null);
        pushTriedFor = null;
        return;
      }
      if (event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") {
        tryRegisterPush(session.user.id);
        return;
      }
      setTimeout(() => {
        loadProfile(session.user.id, session.user.email).then((u) => {
          if (mounted) setUser(u);
        });
        tryRegisterPush(session.user.id);
      }, 0);
    });

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      if (!data.session?.user) {
        setLoading(false);
        return;
      }
      loadProfile(data.session.user.id, data.session.user.email).then((u) => {
        if (!mounted) return;
        setUser(u);
        setLoading(false);
        tryRegisterPush(data.session!.user.id);
      });
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  async function login(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.message.toLowerCase().includes("invalid"))
        throw new Error("E-mail ou senha incorretos");
      throw new Error(error.message);
    }
  }

  async function register(name: string, email: string, password: string, role?: string) {
    const redirectUrl = `${window.location.origin}/`;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: { name, full_name: name, role: role ?? "user" },
      },
    });
    if (error) {
      if (error.message.toLowerCase().includes("already"))
        throw new Error("Este e-mail já está cadastrado");
      throw new Error(error.message);
    }
    if (data.session) {
      try {
        const { sendWelcomeEmail } = await import("@/lib/email.functions");
        await sendWelcomeEmail({ data: { name } });
      } catch (e) {
        console.warn("[auth] welcome email failed:", e);
      }
    }
    // Reforça pedido de permissão de notificações logo após o cadastro
    try {
      const { nudgePushPermission } = await import("@/lib/permission-nudge");
      void nudgePushPermission("generic");
    } catch { /* ignore */ }
    try {
      const { trackQrConversion } = await import("@/lib/qr-tracker");
      await trackQrConversion({
        kind: "signup",
        ref_id: data.user?.id,
        metadata: { role: role ?? "user", needsEmailConfirmation: !data.session },
      });
    } catch { /* ignore */ }
    return { needsEmailConfirmation: !data.session };
  }

  async function googleLogin() {
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      throw result.error instanceof Error ? result.error : new Error(String(result.error));
    }
  }

  async function logout() {
    // 1) desvincula ESTE aparelho da conta que está saindo (push para de
    //    chegar imediatamente, mesmo antes de outro login).
    try {
      const [{ getDeviceMeta }, { releaseDeviceOnLogout }] = await Promise.all([
        import("@/lib/native/device-info"),
        import("@/lib/push-registration.functions"),
      ]);
      const meta = await getDeviceMeta();
      await releaseDeviceOnLogout({ data: { device_id: meta.device_id ?? null } });
    } catch (e) {
      console.warn("[auth] logout: falha ao desvincular aparelho", e);
    }
    // 2) encerra a sessão e limpa qualquer cache local da conta anterior.
    await supabase.auth.signOut();
    setUser(null);
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith("volticar:cache") || key.startsWith("volticar:user")) {
          localStorage.removeItem(key);
        }
      }
      sessionStorage.clear();
    } catch {
      /* storage indisponível */
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, setUser, login, register, googleLogin, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
