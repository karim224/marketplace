import net from "node:net";
import sharp from "sharp";

export const MAX_BYTES = 5 * 1024 * 1024;
export const LIMITS = { avatar: 1, cover: 1, portfolio: 8, project: 5, proposal: 3 } as const;
export type Kind = keyof typeof LIMITS;

/** ClamAV INSTREAM. Throws if the scanner cannot be reached, so an outage never lets a file through. */
function clamScan(data: Buffer): Promise<boolean> {
  const [host, port] = process.env.CLAMD_HOST!.split(":");
  return new Promise((resolve, reject) => {
    const s = net.connect(Number(port) || 3310, host);
    let reply = "";
    s.setTimeout(20_000, () => s.destroy(new Error("scanner timeout")));
    s.on("error", reject);
    s.on("data", (d) => (reply += d));
    s.on("close", () => (/\bOK\b/.test(reply) ? resolve(true) : /FOUND/.test(reply) ? resolve(false) : reject(new Error("scanner error"))));
    const size = Buffer.alloc(4); size.writeUInt32BE(data.length);
    s.write("zINSTREAM\0"); s.write(size); s.write(data); s.write(Buffer.alloc(4));
  });
}

export type Prepared = { data: Buffer; mime: string; ext: string; scan: "clean" | "reencoded" | "unscanned" };
/** Decides the type from the bytes, never from the name or browser MIME type. Returns null when refused. */
export async function prepare(input: Buffer, kind: Kind): Promise<Prepared | null> {
  if (!input.length || input.length > MAX_BYTES) return null;
  if (input.subarray(0, 5).toString("latin1") === "%PDF-") {
    if (kind === "avatar" || kind === "cover") return null;
    if (process.env.CLAMD_HOST) return (await clamScan(input).catch(() => false)) ? { data: input, mime: "application/pdf", ext: "pdf", scan: "clean" } : null;
    // Without a scanner, PDFs are accepted in development only.
    return process.env.NODE_ENV === "production" ? null : { data: input, mime: "application/pdf", ext: "pdf", scan: "unscanned" };
  }
  try {
    const img = sharp(input, { limitInputPixels: 40_000_000 });
    const { format } = await img.metadata();
    if (!["jpeg", "png", "webp"].includes(format ?? "")) return null;
    const [width, height] = kind === "avatar" ? [512, 512] : kind === "cover" ? [1600, 500] : [2000, 2000];
    // Re-encoding drops EXIF (including GPS) and anything hidden after the image data.
    const data = await img.rotate().resize({ width, height, fit: kind === "avatar" || kind === "cover" ? "cover" : "inside", withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
    return { data, mime: "image/webp", ext: "webp", scan: "reencoded" };
  } catch { return null; }
}
