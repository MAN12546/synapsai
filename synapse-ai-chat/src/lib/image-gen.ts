// Local image generation via Stable Diffusion WebUI (Automatic1111) API
// Default: http://localhost:7860
// Alternative: ComfyUI at http://localhost:8188

const SD_BASE_URL = "http://localhost:7860";

export interface GeneratedImage {
  id: string;
  prompt: string;
  imageData: string; // base64 data URL
  timestamp: string;
  model?: string;
}

const GALLERY_KEY = "synapse-image-gallery";

export function loadImageGallery(): GeneratedImage[] {
  try {
    return JSON.parse(localStorage.getItem(GALLERY_KEY) || "[]");
  } catch {
    return [];
  }
}

export function saveToGallery(image: GeneratedImage) {
  const gallery = loadImageGallery();
  gallery.unshift(image);
  // Keep max 50 images (base64 is large)
  if (gallery.length > 50) gallery.pop();
  try {
    localStorage.setItem(GALLERY_KEY, JSON.stringify(gallery));
  } catch {
    // Storage quota exceeded - remove oldest
    gallery.pop();
    localStorage.setItem(GALLERY_KEY, JSON.stringify(gallery));
  }
}

export function deleteFromGallery(id: string) {
  const gallery = loadImageGallery().filter(img => img.id !== id);
  localStorage.setItem(GALLERY_KEY, JSON.stringify(gallery));
}

export function clearGallery() {
  localStorage.removeItem(GALLERY_KEY);
}

// Detect if user wants to generate an image
const IMAGE_TRIGGERS = [
  // Explicit commands
  /^(generate|create|make|draw|paint|design|sketch)\s+(an? )?(image|picture|photo|art|illustration|drawing|painting|icon|logo|wallpaper)\b/i,
  // More conversational but still clear
  /^(can you )?(generate|create|make|draw|paint|design|sketch)\s+me\s+(an? )?(image|picture|photo|art|illustration|drawing|painting|icon|logo|wallpaper)\b/i,
  // Phrasing "image of..."
  /^(show me|I want to see)\s+(an? )?(image|picture|photo|art)\s+of\b/i,
];

export function shouldGenerateImage(message: string): boolean {
  return IMAGE_TRIGGERS.some((regex) => regex.test(message));
}

export function extractImagePrompt(message: string): string {
  return message
    .replace(/\b(generate|create|make|draw|paint|design|sketch|please|can you|could you)\b/gi, "")
    .replace(/\b(an? )?image\b/gi, "")
    .replace(/\b(an? )?picture\b/gi, "")
    .replace(/\b(an? )?photo\b/gi, "")
    .replace(/\b(of|for me)\b/gi, "")
    .replace(/[?!.]+$/, "")
    .trim();
}

export async function generateImageLocal(prompt: string): Promise<string> {
  // Try Automatic1111 API
  const resp = await fetch(`${SD_BASE_URL}/sdapi/v1/txt2img`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt,
      negative_prompt: "blurry, bad quality, distorted, ugly, deformed",
      steps: 20,
      cfg_scale: 7,
      width: 512,
      height: 512,
      sampler_name: "Euler a",
    }),
  });

  if (!resp.ok) {
    throw new Error(`Stable Diffusion error (${resp.status})`);
  }

  const data = await resp.json();
  if (!data.images || data.images.length === 0) {
    throw new Error("No image generated");
  }

  return `data:image/png;base64,${data.images[0]}`;
}

export async function checkSDStatus(): Promise<boolean> {
  try {
    const resp = await fetch(`${SD_BASE_URL}/sdapi/v1/sd-models`, { signal: AbortSignal.timeout(3000) });
    return resp.ok;
  } catch {
    return false;
  }
}

// Recommended models for the user's hardware (8GB RAM, Intel 620 HD):
// 1. stable-diffusion-v1-5 (best balance of quality/speed on CPU)
// 2. anything-v3 (anime style, lightweight)
// 3. openjourney (Midjourney-style, works on CPU)
// 4. dreamshaper (good quality, CPU-friendly)
// Run with: python launch.py --skip-torch-cuda-test --use-cpu all --no-half
