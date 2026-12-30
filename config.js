// config.js
const SUPABASE_URL = "https://wsdnllaczemegnjymcbc.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_LcNJRKxCXXwuz5Ykh3MkQA_sH_5ImSH";

window.sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
