export type Briefing = {
  name: string;
  email: string;
  asset_type: string;
  style: string;
  quantity: number;
  engine: string;
  extras: string[];
  details: string;
  refs: string;
  estimate_low: number;
  estimate_high: number;
};

const url = import.meta.env.PUBLIC_SUPABASE_URL as string | undefined;
const key = import.meta.env.PUBLIC_SUPABASE_KEY as string | undefined;

/** Grava o briefing no Supabase. Sem configuração (ou com erro), devolve 'fallback' e o site abre o WhatsApp. */
export async function sendBriefing(b: Briefing): Promise<'saved' | 'fallback'> {
  if (!url || !key) return 'fallback';
  try {
    const res = await fetch(`${url}/rest/v1/lavyn_briefings`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(b),
    });
    return res.ok ? 'saved' : 'fallback';
  } catch {
    return 'fallback';
  }
}
