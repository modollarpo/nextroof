export const isImageMedia = (m: any): boolean =>
  m.mediaType === 'image' || m.type === 'photo' || m.type === 'image' || (!m.type && !m.mediaType);

export const PLACEHOLDER_IMAGE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" fill="%230B1F33"><rect width="1200" height="800"/><text x="600" y="400" text-anchor="middle" fill="%2314B8A6" font-family="sans-serif" font-size="36">Image Unavailable</text></svg>');
