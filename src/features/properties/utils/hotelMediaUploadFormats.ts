/** Shared image/video rules for onboarding and property Photos & Videos uploads. */

export const HOTEL_MEDIA_ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
]);

export const HOTEL_MEDIA_ALLOWED_VIDEO_MIME_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

export const HOTEL_MEDIA_IMAGE_FORMATS_LABEL =
  "jpg, jpeg, png, webp, avif";

export function hasAllowedHotelMediaImageExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return (
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".png") ||
    lower.endsWith(".webp") ||
    lower.endsWith(".avif")
  );
}

export function hasAllowedHotelMediaVideoExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return (
    lower.endsWith(".mp4") ||
    lower.endsWith(".webm") ||
    lower.endsWith(".mov")
  );
}

export function isAllowedHotelMediaImage(file: File): boolean {
  if (file.type.startsWith("video/")) return false;
  return (
    HOTEL_MEDIA_ALLOWED_IMAGE_MIME_TYPES.has(file.type) ||
    hasAllowedHotelMediaImageExtension(file.name)
  );
}

export function isAllowedHotelMediaVideo(file: File): boolean {
  if (file.type.startsWith("image/")) return false;
  return (
    HOTEL_MEDIA_ALLOWED_VIDEO_MIME_TYPES.has(file.type) ||
    hasAllowedHotelMediaVideoExtension(file.name)
  );
}

export function hotelMediaInvalidSelectionMessage(
  maxFilesPerUpload: number,
): string {
  return `No valid files selected. Images: ${HOTEL_MEDIA_IMAGE_FORMATS_LABEL} up to 5 MB. Videos: mp4/webm/mov up to 50 MB. Max ${maxFilesPerUpload} files per upload.`;
}

export const HOTEL_MEDIA_FILE_INPUT_ACCEPT =
  "image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime,image/*,video/*";