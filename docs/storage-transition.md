# Storage provider transition

Current production remains on Supabase draft-assets and inline published snapshots. Existing draft keys and profile URLs are unchanged. The new server-side media engine is not a public endpoint. Backblaze is disabled by default.

The catalog interface (insert, get, compareAndSwap) must be implemented in Postgres with owner checks, transactional quotas, and revision-checked updates before enabling published-media. Stable UUIDs belong to the catalog, not object keys. A private published-media bucket with tested RLS and authenticated upload/read operations is required. Never accept arbitrary object references from clients or use a public bucket for drafts.

Migration: read original, verify SHA-256 and size, copy to unique immutable destination, read back and verify, atomically switch catalog location, retain source. A durable cleanup job must check current references and publication state before deleting exact retired versions; no automatic deletes are enabled. Failed or ambiguous commits leave both objects intact for reconciliation. Public routes must resolve only currently published asset IDs and verify access on each request. Existing inline snapshots remain supported until migrated.

Do not enable B2 until real authorization, upload, download and deletion tests pass. Do not expose keys in clients, logs or public routes. Quotas must be enforced at the database boundary, not just in client code.
