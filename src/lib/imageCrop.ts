/**
 * Prepare a profile photo or banner before upload: center-crop to the target shape, scale down,
 * and re-encode as WebP (JPEG where WebP encoding isn't supported). Re-encoding also strips
 * EXIF data such as GPS location from phone photos.
 */
export const MAX_INPUT_BYTES = 15 * 1024 * 1024;

export class ImageInputError extends Error {}

export function checkImageFile(f: File): void {
  if (!f.type.startsWith("image/")) throw new ImageInputError("That file isn't an image. Try a JPG, PNG or WebP.");
  if (f.type === "image/svg+xml") throw new ImageInputError("SVG images can't be used here. Try a JPG, PNG or WebP.");
  if (f.size > MAX_INPUT_BYTES) throw new ImageInputError("That image is over 15 MB. Pick a smaller one.");
}

function load(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new ImageInputError("We couldn't read that image. It may be damaged or in an unsupported format."));
    };
    img.src = url;
  });
}

/** Crop `file` to `w`×`h` (cover fit, centered) and return a new File. */
export async function cropImage(file: File, w: number, h: number, name = "image"): Promise<File> {
  checkImageFile(file);
  const img = await load(file);
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;
  if (sw < 32 || sh < 32) throw new ImageInputError("That image is too small. Use one at least 256 pixels wide.");
  const target = w / h;
  let cw = sw;
  let ch = sw / target;
  if (ch > sh) {
    ch = sh;
    cw = sh * target;
  }
  const sx = (sw - cw) / 2;
  const sy = (sh - ch) / 2;
  const scale = Math.min(1, w / cw);
  const ow = Math.round(cw * scale);
  const oh = Math.round(ch * scale);
  const canvas = document.createElement("canvas");
  canvas.width = ow;
  canvas.height = oh;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, sx, sy, cw, ch, 0, 0, ow, oh);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.88));
  const out = blob && blob.type === "image/webp" ? blob : await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
  if (!out) return file;
  const ext = out.type === "image/webp" ? "webp" : "jpg";
  return new File([out], `${name}.${ext}`, { type: out.type });
}
