import React from 'react';
import { Send, List, LogOut } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { useChefeStore } from '@/lib/chefe-store';
import { supabase } from '@/integrations/supabase/client';

interface ChefeHeaderProps {
  onOpenChat: () => void;
}

export const ChefeHeader: React.FC<ChefeHeaderProps> = ({ onOpenChat }) => {
  const brand = useChefeStore((s) => s.profile.brandName);
  const brandLogo = useChefeStore((s) => s.profile.brandLogoUrl);

  return (
    <>
      <header className="sticky top-0 z-40 flex items-center justify-between px-4 py-3 bg-background/95 backdrop-blur border-b border-border transition-colors duration-200">
        <div className="flex items-center gap-3">
          {/* Botão Ícone de Lista de Serviços (Canto Superior Esquerdo) */}
          <button
            className="p-1.5 rounded-lg hover:bg-muted text-foreground transition-colors"
            title="Opções"
            aria-label="Opções"
          >
            <List size={22} />
          </button>

          <h1 className="max-w-[9rem] truncate text-xl font-black tracking-wider uppercase text-foreground">
            {brand || 'CHEFE'}
          </h1>
        </div>

        <img src={brandLogo ?? "/icon-192.png"} alt="Logo da marca" className="h-9 w-9 rounded-full object-cover" />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            onClick={() => supabase.auth.signOut()}
            className="rounded-full bg-muted p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            title="Sair da conta"
            aria-label="Sair da conta"
          >
            <LogOut size={18} />
          </button>
          <button
            onClick={onOpenChat}
            className="relative rounded-full bg-muted p-2 hover:bg-accent text-foreground transition-colors"
            title="Abrir Chat com CEOCHEFE"
            aria-label="Abrir chat com o CEOCHEFE"
          >
            <Send size={20} />
            <span className="absolute right-0 top-0 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-background" />
          </button>
        </div>
      </header>

    </>
  );
};
