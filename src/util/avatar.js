/**
 * Pixel avatar generator (fallback) and high-quality square photo upload processor.
 * Works safely in browser and gracefully degrades in headless Node tests.
 */

const spriteCache = new Map();

export function generatePixelAvatar(seed, female = false) {
  const key = `${seed}:${female ? 1 : 0}`;
  if (spriteCache.has(key)) return spriteCache.get(key);
  if (typeof document === 'undefined') return '';

  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const R = (n) => {
    h = (Math.imul(h, 1103515245) + 12345) >>> 0;
    return (h >>> 16) % n;
  };

  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const x = c.getContext('2d');

  const bgs = ['#1e293b', '#312e81', '#134e4a', '#3b0764', '#451a03'];
  const skins = ['#f5cba7', '#e0ac69', '#c68642', '#8d5524', '#f1c27d'];
  const hairs = ['#111827', '#3b2314', '#5a3825', '#1f2937', '#4a2c2a'];
  const suits = ['#dc2626', '#2563eb', '#16a34a', '#9333ea', '#d97706', '#0d9488'];

  const bg = bgs[R(bgs.length)];
  const skin = skins[R(skins.length)];
  const hair = hairs[R(hairs.length)];
  const suit = suits[R(suits.length)];

  x.fillStyle = bg;
  x.fillRect(0, 0, 16, 16);

  // Shoulders / suit
  x.fillStyle = suit;
  x.fillRect(2, 12, 12, 4);
  x.fillStyle = '#f8fafc';
  x.fillRect(7, 12, 2, 3); // collar/tie accent

  // Neck & head
  x.fillStyle = skin;
  x.fillRect(6, 10, 4, 2);
  x.fillRect(4, 4, 8, 7);

  // Hair
  x.fillStyle = hair;
  x.fillRect(4, 2, 8, 3);
  if (female) {
    x.fillRect(3, 3, 1, 8);
    x.fillRect(12, 3, 1, 8);
    x.fillStyle = '#facc15';
    x.fillRect(3, 9, 1, 1);
    x.fillRect(12, 9, 1, 1);
  } else {
    x.fillRect(3, 3, 1, 3);
    x.fillRect(12, 3, 1, 3);
  }

  // Eyes & mouth
  x.fillStyle = '#111';
  x.fillRect(5, 7, 2, 1);
  x.fillRect(9, 7, 2, 1);
  x.fillStyle = '#991b1b';
  x.fillRect(7, 9, 2, 1);

  const url = c.toDataURL('image/png');
  spriteCache.set(key, url);
  return url;
}

export function getAvatarSrc(entity) {
  if (!entity) return '';
  if (entity.photo) return entity.photo;
  const female = entity.id === 'w' || entity.id === 'v' || entity.gender === 'f';
  return generatePixelAvatar((entity.id || 'npc') + (entity.name || ''), female);
}

/**
 * Reads an uploaded image File, center-crops to square, and scales cleanly
 * to 180x180 JPEG so profile photos look sharp on mobile/desktop while keeping
 * localStorage save footprints small (~6-12 KB per photo).
 */
export function processUploadedPhoto(file, size = 180) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('No file selected'));
    if (!file.type.startsWith('image/')) {
      return reject(new Error('Please choose a valid image file'));
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        try {
          const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
          resolve(dataUrl);
        } catch (err) {
          reject(err);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
