/**
 * Vercel Edge Function — proxy for reading from Supabase.
 * 
 * This bypasses IP-based rate limiting by forwarding requests through
 * the Vercel edge network instead of directly from the user's browser.
 * 
 * Deploy to Vercel with: vercel --prod
 * Required env vars: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 */

export const config = {
  runtime: 'edge',
};

// Vercel Edge Runtime provides process.env as a global (not Node.js)
declare global {
  namespace NodeJS {
    interface ProcessEnv {
      SUPABASE_URL: string;
      SUPABASE_SERVICE_ROLE_KEY: string;
    }
  }
}

export default async function handler(request: Request): Promise<Response> {
  const SUPABASE_URL = process.env.SUPABASE_URL;
  const SUPABASE_SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE) {
    return new Response(
      JSON.stringify({ error: 'Supabase configuration missing' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // Parse query params from the request URL
  const url = new URL(request.url);
  const table = url.searchParams.get('table');
  const prefer = url.searchParams.get('prefer');
  const params = new URLSearchParams();
  
  // Forward all query params except 'table' and 'prefer'
  for (const [key, value] of url.searchParams) {
    if (key !== 'table' && key !== 'prefer') {
      params.append(key, value);
    }
  }

  if (!table) {
    return new Response(
      JSON.stringify({ error: 'Missing table parameter' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // Forward to Supabase with service role key
  const supabaseUrl = `${SUPABASE_URL}/rest/v1/${table}${params.toString() ? '?' + params.toString() : ''}`;

  const fetchHeaders: Record<string, string> = {
    'apikey': SUPABASE_SERVICE_ROLE,
    'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE}`,
  };

  // Support Prefer header for count (e.g., "count=exact")
  if (prefer) {
    fetchHeaders['Prefer'] = prefer;
  }

  try {
    const response = await fetch(supabaseUrl, {
      method: 'GET',
      headers: fetchHeaders,
    });

    if (!response.ok) {
      const text = await response.text();
      return new Response(
        JSON.stringify({ error: `Supabase error: ${response.status} ${text.substring(0, 200)}` }),
        { status: response.status, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const data = await response.json();
    
    // Build response with optional count header
    const responseBody: any = { data, success: true };
    const contentRange = response.headers.get('x-content-range');
    if (contentRange) {
      responseBody.count = parseInt(contentRange.split('/').pop() || '0');
    }

    return new Response(
      JSON.stringify(responseBody),
      { 
        status: 200, 
        headers: { 'Content-Type': 'application/json' },
        // Forward x-content-range header if present
      }
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: `Network error: ${error.message}` }),
      { status: 502, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
