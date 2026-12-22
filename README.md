# React + Vite

# Swoosh

เว็บไซต์สโมสรฟุตบอลในเกม EAFC 26 Mode Clubs

🔗 **Live Demo:** [https://web-swoosh.vercel.app/](https://web-swoosh.vercel.app/)

## Development seed

Development seed data is organized under [supabase/seed.sql](supabase/seed.sql) and the split files in [supabase/seed](supabase/seed).

Run the development seed with:

```sql
\i supabase/seed.sql
```

Notes:
- Seed data is for development only.
- The seed scripts clean application tables without touching auth users.
- Match and statistics seed data is intentionally lightweight and can be replaced later by real league sync data.
