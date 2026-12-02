# docs.ioux.africa — go-live

## Done in code / DB
- Docs app already switches on hostname `docs.ioux.africa` or path `/docs`
- `CORS_ORIGINS` on Render includes `https://docs.ioux.africa`
- Tables `docs_users` / `docs_otp_codes` on Supabase
- Seeded accounts (must change password on first login):

| Email | Role |
|-------|------|
| alfred@ioux.africa | docs_admin |
| ops@ioux.africa | docs_admin |
| sule@afyax.health | docs_reader |

Temporary passwords were set in the seed run (same pattern as `IouxDocs!2026…`). Reset via re-seed if needed:

```bash
DATABASE_URL='<supabase pooler>' DOCS_SEED_USERS='email|Name|docs_admin|TempPass12!' npm run docs:seed
```

## You finish
1. DNS `CNAME docs` → Render target  
2. Render → Custom Domains → `docs.ioux.africa` + TLS  
3. Open `https://docs.ioux.africa` (or until live: `https://uzimax.onrender.com/docs`)  
4. Sign in → change password → Access to add more readers  

## Local preview
`http://localhost:5173/docs` with API on `:8787`
