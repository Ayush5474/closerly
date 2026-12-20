/** Longest side of an uploaded visit photo, in pixels. */
const MAX_SIDE = 1280;

/**
 * Shrinks a camera photo to a JPEG of about 100-300 KB before upload, so it stays well inside the
 * free storage limits and uploads quickly on mobile data.
 */
export async function compressImage(file: File, maxSide = MAX_SIDE, quality = 0.72): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't prepare the photo.");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality),
  );
  if (!blob) throw new Error("This browser can't prepare the photo.");
  return blob;
}
