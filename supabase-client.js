// supabase-client.js
// This file connects the website to your Supabase project.
// Every page loads it, so they all share the same connection.

// 1. Find these in Supabase: Project Settings > API (or "Data API").
//    - Project URL      -> SUPABASE_URL
//    - anon / publishable key -> SUPABASE_ANON_KEY
//
// The anon key is SAFE to put here. It is meant to be public.
// Your data is protected by Row Level Security (RLS) rules, not by hiding this key.
//
// NEVER put the "service_role" / "secret" key here. That key ignores RLS.
const SUPABASE_URL = "https://qbklpuwcsdngyqmacjjr.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_zqVRQQ2k0i1XS_fb4bl-Hw_mXhXTOim";

// 2. Create the client. "supabase" (lowercase) comes from the <script> tag
//    that loads the Supabase library, so we name ours "supabaseClient"
//    to avoid a name clash.
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
