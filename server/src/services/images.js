const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../config');
const { HttpError } = require('../lib/errors');

const MAX_BYTES = 2.5 * 1024 * 1024;
const TYPES = {
  jpeg: { ext: 'jpg', magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  png: { ext: 'png', magic: (b) => b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  webp: { ext: 'webp', magic: (b) => b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP' },
};

/** Decode a "data:image/...;base64,..." string, check it really is an image, and save it. Returns the public path. */
function saveListingImage(listingId, dataUrl) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) throw new HttpError(400, 'Upload a JPEG, PNG or WebP image.');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length === 0 || buf.length > MAX_BYTES) throw new HttpError(400, 'The photo must be smaller than 2.5 MB.');
  const type = TYPES[m[1]];
  if (!type.magic(buf)) throw new HttpError(400, 'That file is not a valid image.');
  fs.mkdirSync(config.uploadDir, { recursive: true });
  const name = `listing-${listingId}-${crypto.randomBytes(6).toString('hex')}.${type.ext}`;
  fs.writeFileSync(path.join(config.uploadDir, name), buf);
  return `/uploads/${name}`;
}

function removeImage(publicPath) {
  if (!publicPath || !publicPath.startsWith('/uploads/')) return;
  const file = path.join(config.uploadDir, path.basename(publicPath));
  fs.promises.unlink(file).catch(() => {});
}

module.exports = { saveListingImage, removeImage, MAX_BYTES };
