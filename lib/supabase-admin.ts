import 'server-only';
import { createClient } from '@supabase/supabase-js';

// Cliente de servidor com a service role: ignora o RLS. Nunca importar em componente de cliente.
// Sem SUPABASE_SERVICE_ROLE_KEY (hoje, com RLS desligado), usa a chave pública como o resto do projeto.
export const supabaseAdmin = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.SUPABASE_SERVICE_ROLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
    { auth: { persistSession: false } },
  );
