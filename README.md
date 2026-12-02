# Guddi Adiouma Registration

Single-page, mobile-friendly registration site for the **Touba DAUST Guddi Adiouma**, built with **React**, **Vite**, **TypeScript**, **plain CSS**, **Supabase** (Postgres + Auth + Row Level Security), and **jsPDF + AutoTable**.

## 1. Supabase Setup

1. Create a Supabase project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run the full script in [`supabase/schema.sql`](./supabase/schema.sql).
   - Creates `public.registrations` and `public.organizers`.
   - Enables Row Level Security (RLS) so:
     - Anyone (`anon` / `authenticated`) can **insert** registrations without an account.
     - Only users listed in `public.organizers` can **read** registrations.

## 2. Create the Organizer Account

1. In the Supabase Dashboard, go to **Authentication → Sign In / Providers → Email** and disable **Allow new users to sign up** (recommended so only organizers you create can sign in).
2. Go to **Authentication → Users → Add user → Create new user**.
   - Enter the organizer's email and a strong password, and check **Auto Confirm User**.
3. Go back to **SQL Editor** and authorize that user by running:

```sql
insert into public.organizers (user_id)
select id
from auth.users
where email = 'organizer@example.com'
on conflict (user_id) do nothing;
```

## 3. Local Development

```bash
cp .env.example .env
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from
# Supabase Dashboard -> Project Settings -> API

npm install
npm run dev
```

## 4. Deploy on Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository (Vercel automatically detects Vite via `vercel.json`).
3. Add two **Environment Variables** in Vercel Project Settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Click **Deploy**.

## Usage

- **Students**: Open the site URL, enter **Full Name** and **Dormitory**, and tap **Register**.
- **Organizer**: Click the discreet **Organizer sign in** link on the same page, sign in with the authorized Supabase account, and click **Download PDF** to export all registrations in a two-column (**Full Name**, **Dormitory**) paginated PDF table.

