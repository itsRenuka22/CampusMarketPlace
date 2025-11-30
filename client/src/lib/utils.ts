import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Get the API base URL from environment variable or default to localhost
 */
export function getApiBaseUrl(): string {
  return import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api'
}

/**
 * Convert image URLs to full URLs using the API base URL
 * Handles both relative paths (/uploads/...) and full URLs
 */
export function convertImageUrls(imageUrls: string[] | null): string[] {
  if (!imageUrls) return [];
  
  const API_BASE = getApiBaseUrl();
  const IMAGE_BASE = API_BASE.replace(/\/api$/, '') + '/api/listings/images';

  return imageUrls.map(url => {
    // If it's already a full URL or data URL, return as is
    if (typeof url === 'string' && (url.startsWith('http') || url.startsWith('data:'))) {
      return url;
    }

    // If it's a path like '/uploads/...' or just a filename, normalize to the image endpoint
    const segments = String(url || '').split('/');
    const filename = segments[segments.length - 1];
    if (!filename) return '';
    return `${IMAGE_BASE}/${encodeURIComponent(filename)}`;
  }).filter(Boolean) as string[];
}
