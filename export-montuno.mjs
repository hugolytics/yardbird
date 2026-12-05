// Older local workflows still call this entry point directly.
process.argv[2]='--montuno';
await import('./scripts/export-reader.mjs');
