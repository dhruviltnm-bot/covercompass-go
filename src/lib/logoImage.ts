/**
 * Turn an uploaded logo into a small image the demo can keep in the browser (2026-11-18): it is
 * scaled to fit 400 × 200 pixels and saved as PNG (keeping transparency), or WebP if the PNG is
 * still large. Nothing is uploaded anywhere.
 */
const MAX_WIDTH = 400;
const MAX_HEIGHT = 200;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const TARGET_LENGTH = 300_000;
export const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];

export class LogoError extends Error {}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new LogoError("That image couldn't be read. Try a PNG or JPEG file."));
    };
    img.src = url;
  });
}

export async function logoFromFile(file: File): Promise<string> {
  if (!LOGO_TYPES.includes(file.type))
    throw new LogoError("Choose a PNG, JPEG or WebP image.");
  if (file.size > MAX_FILE_BYTES) throw new LogoError("Choose an image under 5 MB.");
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_WIDTH / img.naturalWidth, MAX_HEIGHT / img.naturalHeight);
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new LogoError("Your browser couldn't prepare the image.");
  context.drawImage(img, 0, 0, width, height);
  const png = canvas.toDataURL("image/png");
  if (png.length <= TARGET_LENGTH) return png;
  const webp = canvas.toDataURL("image/webp", 0.9);
  if (webp.startsWith("data:image/webp") && webp.length <= TARGET_LENGTH) return webp;
  // JPEG has no transparency, so see-through parts go white rather than black.
  context.globalCompositeOperation = "destination-over";
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  const jpeg = canvas.toDataURL("image/jpeg", 0.85);
  if (jpeg.length <= TARGET_LENGTH) return jpeg;
  throw new LogoError("That image is too detailed to use as a logo. Try a simpler one.");
}
