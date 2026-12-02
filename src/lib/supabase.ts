import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface Registration {
  id: number;
  full_name: string;
  dormitory: string;
  created_at: string;
}

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL?.trim() ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
  '';
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

function requireClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment.'
    );
  }
  return supabase;
}

export function normalizeField(value: string): string {
  return value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .normalize('NFC');
}

/**
 * Inserts a new student registration without requiring an account.
 * Note: Intentionally does NOT chain `.select()` because RLS restricts
 * SELECT access exclusively to the authorized organizer account.
 */
export async function submitRegistration(
  fullName: string,
  dormitory: string
): Promise<void> {
  const client = requireClient();
  const cleanName = normalizeField(fullName);
  const cleanDorm = normalizeField(dormitory);

  if (!cleanName || !cleanDorm) {
    throw new Error('Please enter both Full Name and Dormitory.');
  }

  const { error } = await client.from('registrations').insert({
    full_name: cleanName,
    dormitory: cleanDorm,
  });

  if (error) {
    throw new Error('Could not save your registration. Please try again.');
  }
}

export async function checkIsOrganizer(): Promise<boolean> {
  if (!supabase) {
    return false;
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    return false;
  }

  const { data, error } = await supabase.rpc('is_organizer');
  if (error) {
    return false;
  }

  return data === true;
}

export async function signInOrganizer(
  email: string,
  password: string
): Promise<{ authorized: boolean }> {
  const client = requireClient();

  const { error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    throw new Error('Invalid email or password.');
  }

  const authorized = await checkIsOrganizer();
  if (!authorized) {
    await client.auth.signOut();
    throw new Error('This account is not authorized as an organizer.');
  }

  return { authorized: true };
}

export async function signOutOrganizer(): Promise<void> {
  if (!supabase) {
    return;
  }
  await supabase.auth.signOut();
}

export async function fetchAllRegistrations(): Promise<Registration[]> {
  const client = requireClient();

  // Paginate through Supabase's 1,000-row default cap so every student is exported
  const pageSize = 1000;
  const allRows: Registration[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await client
      .from('registrations')
      .select('id, full_name, dormitory, created_at')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) {
      throw new Error('Could not load registrations. Please make sure you are signed in.');
    }

    const batch = (data ?? []) as Registration[];
    allRows.push(...batch);

    if (batch.length < pageSize) {
      break;
    }
    from += pageSize;
  }

  return allRows;
}
