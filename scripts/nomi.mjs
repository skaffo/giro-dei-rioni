// Stampa le regole di src/nomi.ts come vanno scritte in supabase/schema.sql (funzione nome_pulito). Uso: node scripts/nomi.mjs
import { A, DA, REGOLE } from '../src/nomi.ts'
console.log(`  buoni text := '${REGOLE.innocenti}';\n  dentro text := '${REGOLE.dentro}';\n  intere text := '^(${REGOLE.intere})$';\n  attaccate text := '${REGOLE.attaccate}';\n  da text := '${DA}'; a text := '${A}';`)
