# Restore movie entry on home

Requirement: restore movie discovery and direct movie learning removed by the lemon home redesign. Preserve movie data APIs and existing offline behavior.

Changes: book/movie home selector, movie catalog and direct start buttons, category-specific sentence and continue card. Movie empty state disables the category CTA rather than silently starting a book. Garden still derives progress across both media. No DB changes or new copyrighted content; test movie and dialogue are fictional fixtures. Mock Supabase configuration is limited to the Playwright dev server and tests intercept every request.

Acceptance: movie choice -> movie quote -> lesson -> result -> movie garden progress; unavailable movie state cannot start a book; book entry still works. Tests included in Verify.
