// Writes docs/PHOTO_CREDITS.md from the same data the site uses.  Run: node tools/make_credits.mjs
import fs from 'node:fs';
import { PHOTOS } from '../client/src/data/photos.js';
import { photoUsage } from '../client/src/data/places.js';

const usage = photoUsage();
const rows = Object.entries(PHOTOS).map(([id, p]) =>
  `| ${id} | ${p.alt.replace(/\|/g, '/')} | ${(usage[id] || 'Not shown on the site').replace(/\|/g, '/')} | ${p.source.replace(/\|/g, '/')} | To confirm |`);
const md = `# Photo credits

Every picture on the site is a photograph supplied by the project author. Where the supplied file named a business, that
name is recorded as the source. **The licence for each photo still has to be confirmed** before the site is shown publicly
or used commercially. Fill in the last column as you confirm each one, and keep the on-site credits page (\`/credits\`) in step.

| Id | What it shows | Used for | Source | Licence |
|---|---|---|---|---|
${rows.join('\n')}

${rows.length} photos.

## Left out on purpose
- Photos carrying another site's watermark or a licence notice (they would show someone else's logo, and cropping it out would remove the owner's credit).
- Photos of people who have not agreed to appear (portraits, posed groups, children).
- Photos whose country or place could not be confirmed.
`;
fs.writeFileSync(new URL('../docs/PHOTO_CREDITS.md', import.meta.url), md);
console.log('docs/PHOTO_CREDITS.md written,', rows.length, 'photos');
