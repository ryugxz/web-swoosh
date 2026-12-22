# Authentication Architecture — v2 Redesign

## Architecture

```text
React page / route
  → AuthContext and hooks
  → authService / userService / customerService
  → authRepository / userRepository / customerRepository
  → Supabase Auth, PostgREST, and Storage
```

Only repositories import the Supabase client. The browser uses the anon key; no service-role key is ever placed in Vite variables.

## Two User Types, Two Tables

| Type | Table | Auth Flow | Signup |
|---|---|---|---|
| Admin / Staff | `users` | Manual creation + Supabase Auth | No public signup. Created manually via SQL or admin dashboard. |
| Customer | `customers` | Public registration via Supabase Auth | Public signup with email verification. |

A given `auth.users` row maps to either `users` OR `customers`, never both. The Auth trigger checks `raw_user_meta_data->>'account_type'` to route to the correct table.

**Players have zero authentication.** No login, no signup, no auth reference, no profile_id.

## Customer Registration Flow

1. Registration validates email, password, username, and display name locally.
2. `auth.signUp` stores `{ account_type: 'customer', username, display_name }` as metadata and sends a verification link.
3. The database trigger detects `account_type = 'customer'` and creates a `public.customers` row with `customer` role and `active` status. It uses the Auth user UUID as the primary key.
4. Login uses `signInWithPassword` and rejects users without `email_confirmed_at`.
5. The Supabase client persists and refreshes its session. `AuthContext` restores it on startup and listens to `onAuthStateChange`.
6. On a valid session, the context checks both `users` and `customers` tables to determine the account type and loads the appropriate profile.

## Admin Login Flow

1. Admin users authenticate through the same Supabase Auth login endpoint.
2. After successful auth, the system checks the `users` table for a matching row.
3. If found, the admin role is loaded. If not found in `users`, the system checks `customers`.
4. Admin accounts are created manually — there is no admin signup flow.

## Roles and Route Protection

- Roles live only in `public.users` (admin/staff) and `public.customers` (customer). Client metadata is never used for authorization.
- `ProtectedRoute` requires a restored user session.
- `AdminRoute` requires a database-loaded `admin` or `staff` role from the `users` table.
- `PublicRoute` redirects authenticated users away from login/register pages but allows password recovery.

## RLS Policy Model

`private.is_admin()` is a non-exposed, security-definer function used only inside policies. It reads the active user role and avoids recursive policy checks. Client-side `isAdmin` controls navigation only; every database mutation is enforced by RLS.

| Resource | Customer Access | Admin Access |
|---|---|---|
| Users | No access | Read own profile, manage all (admin) |
| Customers | Select/update own profile | CRUD all |
| Customer Addresses | Own addresses only | CRUD all |
| Players | Public read | CRUD |
| Products | Public read | CRUD |
| Product Categories | Public read | CRUD |
| Product Images | Public read | CRUD |
| Product Variants | Public read | CRUD |
| Orders | Own orders only | Manage all |
| Order Items | Own order items only | Manage all |
| Matches | Public read | CRUD |
| Match Player Stats | Public read | CRUD |
| Leagues | Public read | CRUD |
| Teams | Public read | CRUD |
| League Teams | Public read | CRUD |
| Notifications | Own notifications only | Manage all |
| Settings | No access | CRUD |
| Audit Logs | No access | Read-only |
| `avatars` objects | Own `<auth.uid()>/...` folder | No browser bypass |
| `players` objects | Public read (signed URL) | Upload/delete |
| `products` objects | Public read (signed URL) | Upload/delete |

## Avatar Handling

Customer avatar objects live in the private `avatars` bucket as `<customer-id>/avatar.<extension>`. The customer record stores the object path, never a permanent public URL. `customerService` creates an expiring signed URL only when hydrating a profile. Validates JPG/PNG/WebP and a 5 MB maximum, supports replacement, and removes old objects.

## Required Supabase Dashboard Settings

1. In **Authentication → Providers**, enable Email and disable unused providers.
2. In **Authentication → Email**, enable Confirm email.
3. Set the Site URL to the deployed app URL. Add redirect URLs for `http://localhost:5173/login`, `http://localhost:5173/reset-password`, and production equivalents.
4. Set minimum password length to at least 8 characters.
5. Apply the v2 migration SQL in order.
6. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_APP_URL`; never use a service-role key in the browser.

## First Administrator

After creating an admin user in Supabase Auth (manually or via dashboard), run the admin bootstrap SQL to insert the corresponding `users` row with `role = 'admin'`. This is a one-time manual step. Normal signup cannot assign an administrator role.

## Verification

- Register a customer and verify the `customers` row is created (not `users`).
- Verify email before login succeeds.
- Confirm session restoration after browser refresh.
- Verify `/profile` redirects to login for unauthenticated users.
- Verify `/admin` redirects non-admins home.
- Verify a player record can be created without any auth account.
- Run RLS queries as customer and admin to validate the policy matrix.
