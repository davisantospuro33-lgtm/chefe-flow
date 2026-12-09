import { useState } from "react";
import { LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { chefeLogout } from "@/lib/chefe-auth.functions";
import { FlowButton } from "./FlowButton";

/**
 * Saída do painel — ORDEM 10.
 *
 * Logout completo nas duas sessões que o painel pode ter:
 * - Supabase Auth (`signOut`): revoga a sessão no servidor e limpa o
 *   armazenamento local. O gate reage por `onAuthStateChange` (SIGNED_OUT)
 *   e desmonta o painel + o contexto profissional.
 * - PIN legado (`chefeLogout`): apaga o cookie `chefe_session`, para não
 *   restar acesso legado após a saída.
 *
 * Se o `signOut` falhar (ex.: rede), o erro é exibido e o usuário permanece
 * logado — nunca se finge logout. Não há revogação global de sessões em
 * outros dispositivos: o Supabase revoga o refresh token desta sessão.
 */
export function LogoutButton() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function logout() {
    setError(null);
    setLoading(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      await chefeLogout();
    } catch {
      setError("Não foi possível sair. Verifique a conexão e tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <FlowButton
        variant="ghost"
        size="sm"
        onClick={() => void logout()}
        disabled={loading}
        aria-label="Sair do painel"
      >
        <LogOut className="mr-2 h-4 w-4" />
        {loading ? "Saindo…" : "Sair"}
      </FlowButton>
      {error && (
        <p role="alert" className="mt-1 text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
