// Two JSON documents (auth, state) in a private Vercel Blob store.
// Off Vercel they live in .data/ so the app runs locally with no dependencies.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const onVercel = Boolean(process.env.VERCEL);
const dir = process.env.DATA_DIR || '.data';
// Preview deployments never touch production logs.
const prefix = process.env.VERCEL_ENV === 'production' ? 'prod' : 'preview';

class Conflict extends Error {}

// A compressed download carries a weak tag (W/"abc"), which a conditional write never matches.
export const strong = (etag) => etag?.replace(/^W\//, '');

async function read(name) {
  if (!onVercel) {
    try {
      const text = await readFile(`${dir}/${name}.json`, 'utf8');
      return { data: JSON.parse(text) };
    } catch (e) {
      if (e.code === 'ENOENT') return { data: null };
      throw e;
    }
  }
  const { get } = await import('@vercel/blob');
  const res = await get(`${prefix}/${name}.json`, { access: 'private', useCache: false });
  if (!res) return { data: null };
  return { data: JSON.parse(await new Response(res.stream).text()), etag: strong(res.blob.etag) };
}

async function write(name, data, etag) {
  const body = JSON.stringify(data);
  if (!onVercel) {
    await mkdir(dir, { recursive: true });
    await writeFile(`${dir}/${name}.json`, body);
    return;
  }
  const { put, BlobPreconditionFailedError } = await import('@vercel/blob');
  try {
    await put(`${prefix}/${name}.json`, body, {
      access: 'private',
      contentType: 'application/json',
      // With no etag this is the first write: refuse to overwrite one that beat us.
      ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
    });
  } catch (e) {
    if (e instanceof BlobPreconditionFailedError || (!etag && /already exists/i.test(e.message))) {
      throw new Conflict(`${e.message} Sent ${etag}`);
    }
    throw e;
  }
}

export const load = async (name) => (await read(name)).data;

// Read, change, write; start over if someone else wrote in between.
export async function update(name, change) {
  for (let attempt = 0; ; attempt++) {
    const { data, etag } = await read(name);
    const next = await change(data);
    if (next === undefined) return data;
    try {
      await write(name, next, etag);
      return next;
    } catch (e) {
      if (!(e instanceof Conflict) || attempt >= 4) throw e;
      await new Promise((r) => setTimeout(r, 100 * 2 ** attempt));
    }
  }
}
