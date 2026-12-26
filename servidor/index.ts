// Entrada para Supabase Edge Functions.
import postgres from 'npm:postgres@3.4.5';
import { crearApi } from './api.js';
const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 2, prepare: false, idle_timeout: 20 });
Deno.serve(crearApi(sql));
