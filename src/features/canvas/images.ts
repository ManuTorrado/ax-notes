import type { CanvasAction, CanvasImage } from "../notes/model";

// Positions use the same logical coordinates as the ink layer.
export function imagesFor(actions: CanvasAction[]) {
  const images = new Map<string, CanvasImage>();
  for (const action of actions) {
    if (
      "image" in action &&
      action.image.src.startsWith("data:image/png;base64,")
    ) {
      images.set(action.image.id, { ...action.image });
    } else if ("move" in action) {
      const image = images.get(action.move.id);
      if (image) {
        image.x = action.move.x;
        image.y = action.move.y;
      }
    }
  }
  return [...images.values()];
}

export async function readImage(file: File): Promise<CanvasImage> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 2000 / bitmap.width, 1200 / bitmap.height);
    const buffer = document.createElement("canvas");
    buffer.width = Math.max(1, Math.round(bitmap.width * scale));
    buffer.height = Math.max(1, Math.round(bitmap.height * scale));
    buffer
      .getContext("2d")!
      .drawImage(bitmap, 0, 0, buffer.width, buffer.height);
    const fit = Math.min(1, 650 / bitmap.width, 390 / bitmap.height);
    const width = bitmap.width * fit,
      height = bitmap.height * fit;
    return {
      id: crypto.randomUUID(),
      src: buffer.toDataURL("image/png"),
      width,
      height,
      x: (1000 - width) / 2,
      y: (600 - height) / 2,
    };
  } finally {
    bitmap.close();
  }
}

export function copyImage(image: CanvasImage) {
  const png = fetch(image.src).then((response) => response.blob());
  return navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
}
