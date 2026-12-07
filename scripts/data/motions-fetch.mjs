// Fetches candidate housing-related motions from the Tweede Kamer open data (OData v4)
// and writes a frozen snapshot to data/raw/tk-motions.json plus a manifest entry.
//
// The server-side filter is deliberately broad (substring stems on the lower-cased
// summary). The strict, documented selection rule is applied later in
// text-network-build.mjs so that it can be audited without network access.
//
// Usage: node scripts/data/motions-fetch.mjs
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = resolve(ROOT, 'data/raw/tk-motions.json');
const MANIFEST = resolve(ROOT, 'data/raw/MANIFEST.tk.json');

const BASE = 'https://gegevensmagazijn.tweedekamer.nl/OData/v4/2.0/Zaak';
const FROM = '2012-01-01T00:00:00Z';
const STEMS = ['won', 'huur', 'bouw', 'hypothe', 'starter', 'daklo', 'huisvest', 'corporatie', 'verhuur', 'leegstand', 'woz', 'erfpacht', 'kraak'];

const DELAY_MS = 400;

const stemFilter = STEMS.map((s) => `contains(tolower(Onderwerp),'${s}')`).join(' or ');
const filter = `Soort eq 'Motie' and Verwijderd eq false and GestartOp ge ${FROM} and (${stemFilter})`;
const expand =
  "ZaakActor($filter=(Relatie eq 'Indiener' or Relatie eq 'Medeindiener') and Verwijderd eq false;$select=ActorFractie,Relatie)," +
  'Besluit($filter=Verwijderd eq false;$select=BesluitSoort)';
const params = new URLSearchParams({
  $filter: filter,
  $select: 'Id,Nummer,Titel,Onderwerp,GestartOp,Vergaderjaar',
  $expand: expand,
  $orderby: 'GestartOp,Id',
});
const firstUrl = `${BASE}?${params.toString()}`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 4) {
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (res.ok) return await res.json();
      if (res.status < 500 && res.status !== 429) throw new Error(`HTTP ${res.status} for ${url}`);
    } catch (e) {
      if (i === tries) throw e;
    }
    await sleep(DELAY_MS * 2 ** i);
  }
  throw new Error(`Failed after ${tries} tries: ${url}`);
}

const rows = [];
let url = firstUrl;
let page = 0;
while (url) {
  const json = await getJson(url);
  for (const z of json.value) {
    rows.push({
      id: z.Id,
      nummer: z.Nummer,
      titel: z.Titel,
      onderwerp: z.Onderwerp,
      gestartOp: z.GestartOp,
      vergaderjaar: z.Vergaderjaar,
      indieners: (z.ZaakActor ?? []).map((a) => ({ fractie: a.ActorFractie, relatie: a.Relatie })),
      besluiten: (z.Besluit ?? []).map((b) => b.BesluitSoort),
    });
  }
  page += 1;
  console.log(`page ${page}: +${json.value.length} (total ${rows.length})`);
  url = json['@odata.nextLink'] ?? null;
  if (url) await sleep(DELAY_MS);
}

rows.sort((a, b) => (a.gestartOp + a.id).localeCompare(b.gestartOp + b.id));
const body = JSON.stringify(rows, null, 1) + '\n';
await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, body);
const sha256 = createHash('sha256').update(body).digest('hex');

let manifest = {};
try {
  manifest = JSON.parse(await readFile(MANIFEST, 'utf8'));
} catch {}
manifest['data/raw/tk-motions.json'] = {
  description:
    'Tweede Kamer motions (Zaak, Soort=Motie, not deleted, GestartOp >= 2012-01-01) whose summary contains a broad housing-related stem; with submitters (Indiener, Medeindiener party) and decision types.',
  source: 'https://gegevensmagazijn.tweedekamer.nl/OData/v4/2.0/Zaak',
  requestUrl: firstUrl,
  pagination: 'server-driven paging via @odata.nextLink (250 rows per page)',
  licence: 'Tweede Kamer open data; terms at https://opendata.tweedekamer.nl',
  retrievedAtUtc: new Date().toISOString(),
  rowCount: rows.length,
  sha256,
};
await writeFile(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
console.log(`wrote ${rows.length} rows, sha256 ${sha256}`);
