// Supabase Edge Function: get_payment_proof_url
// Validates the caller's custom admin session via PostgREST RPC admin_me (forwarding x-admin-token),
// ensures the admin role is 'owner' or 'staff', and returns a 5-minute signed URL for the private
// payment-proofs bucket using SUPABASE_SERVICE_ROLE_KEY (server-side secret only).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin')?.trim() || '';
  const allowedEnv = (Deno.env.get('ALLOWED_ORIGINS') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  let allowOrigin = '';
  if (origin) {
    if (allowedEnv.length > 0) {
      if (allowedEnv.includes(origin)) {
        allowOrigin = origin;
      }
    } else if (/^https:\/\/[^\s/]+$/i.test(origin) || /^http:\/\/localhost(?::\d+)?$/i.test(origin)) {
      allowOrigin = origin;
    }
  }

  return {
    ...(allowOrigin ? { 'Access-Control-Allow-Origin': allowOrigin } : {}),
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-admin-token',
  };
}

function jsonResponse(req: Request, body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...getCorsHeaders(req),
      'Content-Type': 'application/json',
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) });
  }

  if (req.method !== 'POST') {
    return jsonResponse(req, { error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return jsonResponse(req, { error: 'Edge Function environment is not configured' }, 500);
  }

  const adminToken = req.headers.get('x-admin-token')?.trim() || '';
  if (!adminToken) {
    return jsonResponse(req, { error: 'Invalid or expired admin session' }, 401);
  }

  let body: { path?: unknown };
  try {
    body = (await req.json()) as { path?: unknown };
  } catch {
    return jsonResponse(req, { error: 'Invalid JSON body' }, 400);
  }

  const rawPath = typeof body.path === 'string' ? body.path.trim() : '';
  if (!rawPath || rawPath.startsWith('/') || rawPath.includes('..') || rawPath.includes('\\')) {
    return jsonResponse(req, { error: 'Invalid payment proof path' }, 400);
  }

  // 1. Validate the admin token by calling admin_me with the exact x-admin-token header
  const verifyRes = await fetch(`${supabaseUrl}/rest/v1/rpc/admin_me`, {
    method: 'POST',
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${supabaseAnonKey}`,
      'Content-Type': 'application/json',
      'x-admin-token': adminToken,
    },
    body: '{}',
  });

  if (!verifyRes.ok) {
    return jsonResponse(req, { error: 'Invalid or expired admin session' }, 401);
  }

  const adminMe = (await verifyRes.json()) as { role?: string };
  if (adminMe.role !== 'owner' && adminMe.role !== 'staff') {
    return jsonResponse(req, { error: 'Only Owner and Staff can view payment proofs' }, 403);
  }

  // 2. Generate a 5-minute (300s) signed URL using the server-side service role key
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await serviceClient.storage
    .from('payment-proofs')
    .createSignedUrl(rawPath, 300);

  if (error || !data?.signedUrl) {
    return jsonResponse(req, { error: error?.message || 'Unable to sign payment proof URL' }, 500);
  }

  return jsonResponse(req, { signedUrl: data.signedUrl }, 200);
});
