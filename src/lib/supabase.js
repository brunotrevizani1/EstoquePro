import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

/** true quando o .env está preenchido com um projeto Supabase real */
export const hasSupabase = Boolean(
  url && key && url.startsWith('http') && !url.includes('xxxxxxxxxxxx')
)

export const supabase = hasSupabase ? createClient(url, key) : null
