/**
 * supabase-client.js
 * Inicializa o cliente oficial do Supabase no navegador.
 * A chave publishable é própria para aplicações públicas; nunca coloque
 * aqui uma chave secret ou service_role.
 */
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://cenjsrbgvzuklgicsuxh.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_XtD61uKnFiaVZa3_9iwMPQ_HARkyCkh';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

// Disponibiliza o cliente para os scripts clássicos do aplicativo.
window.supabaseClient = supabase;
window.supabaseClientReady = Promise.resolve(supabase);

console.info('[Supabase] Cliente inicializado. A autenticação e o salvamento remoto ainda não foram integrados.');
