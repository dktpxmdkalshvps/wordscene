# Independent movie loading

Observed: deployed public app contains Supabase project URL vopkpnochmnilgvdafnf.supabase.co. Read-only requests from this execution environment to movie and book REST endpoints returned HTTP 503/upstream connection failure. This does not prove rows were deleted or establish the user's network behavior. Prior PR changed no DB rows; its passing tests used fixtures and did not validate production availability.

Confirmed code defect: empty/failed book queries exited before movie fetching; local fallback contains books only. Fix: start approved movie query independently and continue processing it after book fallback. Keep selected-only visibility. Distinguish loading, successful empty result and failure on home; add reload action. No DB/RLS/schema mutation and no fabricated/restored rows.

Regression coverage: books empty + movies available, books 503 + movies available, successful empty movies distinguished from movie request failure. Existing full movie learning and offline tests remain. Real row count and backend availability remain unverified while public endpoint is unreachable from this environment.
