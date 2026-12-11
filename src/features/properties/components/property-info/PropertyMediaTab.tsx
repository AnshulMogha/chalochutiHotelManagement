import { useState, useEffect, useCallback, useRef, type DragEvent, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { adminService, type HotelMediaItem, type HotelRoom } from "@/features/admin/services/adminService";
import { Building2, Image as ImageIcon, Plus, Upload, X, Check, Tag, Play, Trash2, ChevronDown, ChevronRight, MoreVertical, ArrowUp, ArrowDown, CheckSquare, Square, Loader2, BedDouble, Camera, Eye } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Toast, useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";
import { isVideoMediaUrl } from "@/features/properties/utils/mediaPreview";
import {
  MAX_FILES_PER_UPLOAD,
  MEDIA_TAGS,
} from "@/features/properties/components/steps/PhotosAndVideosStep/constants";
import type { MediaTag } from "@/features/properties/components/steps/PhotosAndVideosStep/types";
import { UploadModal } from "@/features/properties/components/steps/PhotosAndVideosStep/UploadModal";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface PropertyMediaTabProps {
  hotelId: string;
  rooms: HotelRoom[];
  isLoadingRooms?: boolean;
}

type ActiveTab = "hotel" | "rooms";

interface MediaFile {
  imageId: number;
  imageUrl: string;
  thumbnailUrl: string;
  category: string | null;
  sortOrder: number;
  roomId: string | null;
  roomKey: string | null;
  roomName: string | null;
  cover: boolean;
}

function mapHotelMediaItem(item: HotelMediaItem): MediaFile {
  return {
    imageId: item.imageId,
    imageUrl: item.imageUrl,
    thumbnailUrl: item.thumbnailUrl,
    category: item.category,
    sortOrder: item.sortOrder,
    roomId: item.roomId,
    roomKey: item.roomKey,
    roomName: item.roomName,
    cover: item.cover,
  };
}

function isMediaVideoItem(item: MediaFile): boolean {
  return isVideoMediaUrl(item.imageUrl) || isVideoMediaUrl(item.thumbnailUrl);
}

function isHotelLevelImage(item: MediaFile): boolean {
  return !item.roomId && !isMediaVideoItem(item);
}

function buildRoomMediaMapFromItems(items: MediaFile[]): Record<string, MediaFile[]> {
  const map: Record<string, MediaFile[]> = {};
  for (const item of items) {
    if (!item.roomId) continue;
    if (!map[item.roomId]) map[item.roomId] = [];
    map[item.roomId].push(item);
  }
  return map;
}

export function PropertyMediaTab({
  hotelId,
  rooms,
  isLoadingRooms = false,
}: PropertyMediaTabProps) {
  const { toast, showToast, hideToast } = useToast();
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const hotelMediaRequestRef = useRef<{
    key: string;
    promise: Promise<HotelMediaItem[]>;
  } | null>(null);
  const roomMediaRequestRef = useRef<
    Map<string, Promise<HotelMediaItem[]>>
  >(new Map());
  const [activeTab, setActiveTab] = useState<ActiveTab>("hotel");
  const [hotelMedia, setHotelMedia] = useState<MediaFile[]>([]);
  const [roomMediaMap, setRoomMediaMap] = useState<Record<string, MediaFile[]>>({});
  const [expandedRooms, setExpandedRooms] = useState<Set<string>>(new Set());
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [duplicateUploadError, setDuplicateUploadError] = useState<{
    message: string;
    files: Array<{ name: string; sizeMb: string }>;
  } | null>(null);
  const [uploadRoomKey, setUploadRoomKey] = useState<string | null>(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showTagModal, setShowTagModal] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<MediaFile | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [draggedImageId, setDraggedImageId] = useState<number | null>(null);
  const [dragOverImageId, setDragOverImageId] = useState<number | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedImageIds, setSelectedImageIds] = useState<Set<number>>(new Set());

  const applyHotelMedia = useCallback((data: HotelMediaItem[]) => {
    const mapped = data.map(mapHotelMediaItem);
    setHotelMedia(mapped);
    setRoomMediaMap((prev) => ({
      ...prev,
      ...buildRoomMediaMapFromItems(mapped),
    }));
  }, []);

  const loadHotelMedia = useCallback(
    async (options?: { refresh?: boolean }) => {
      if (!hotelId) return;
      if (options?.refresh) {
        hotelMediaRequestRef.current = null;
      }

      const key = hotelId;
      if (hotelMediaRequestRef.current?.key !== key) {
        hotelMediaRequestRef.current = {
          key,
          promise: adminService.getHotelMedia(hotelId),
        };
      }

      const { promise } = hotelMediaRequestRef.current;
      setIsLoading(true);
      try {
        const data = await promise;
        applyHotelMedia(data);
      } catch (error) {
        if (hotelMediaRequestRef.current?.key === key) {
          hotelMediaRequestRef.current = null;
        }
        console.error("Error fetching hotel media:", error);
        showToastRef.current("Failed to load hotel media", "error");
      } finally {
        setIsLoading(false);
      }
    },
    [applyHotelMedia, hotelId],
  );

  const fetchRoomMedia = useCallback(
    async (roomId: string, options?: { refresh?: boolean }) => {
      if (!hotelId || !roomId) return;
      if (options?.refresh) {
        roomMediaRequestRef.current.delete(roomId);
      }

      let promise = roomMediaRequestRef.current.get(roomId);
      if (!promise) {
        promise = adminService.getRoomMedia(hotelId, roomId);
        roomMediaRequestRef.current.set(roomId, promise);
      }

      try {
        const data = await promise;
        setRoomMediaMap((prev) => ({
          ...prev,
          [roomId]: data.map(mapHotelMediaItem),
        }));
      } catch (error) {
        roomMediaRequestRef.current.delete(roomId);
        console.error("Error fetching room media:", error);
        showToastRef.current("Failed to load room media", "error");
      }
    },
    [hotelId],
  );

  const resolveRoomByIdentifier = (identifier: string) =>
    rooms.find((r) => r.roomKey === identifier || r.roomId === identifier);

  const loadedHotelIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!hotelId) return;
    if (loadedHotelIdRef.current !== hotelId) {
      hotelMediaRequestRef.current = null;
      roomMediaRequestRef.current.clear();
      setHotelMedia([]);
      setRoomMediaMap({});
      loadedHotelIdRef.current = hotelId;
    }
    void loadHotelMedia();
  }, [hotelId, loadHotelMedia]);

  const handleToggleRoom = (roomId: string) => {
    const isExpanded = expandedRooms.has(roomId);
    if (isExpanded) {
      setExpandedRooms(prev => {
        const newSet = new Set(prev);
        newSet.delete(roomId);
        return newSet;
      });
    } else {
      setExpandedRooms(prev => new Set(prev).add(roomId));
      if (roomMediaMap[roomId] === undefined) {
        void fetchRoomMedia(roomId);
      }
    }
  };

  const handleFilesUpload = async (files: File[]) => {
    if (!files || files.length === 0) return;

    const maxImageSize = 5 * 1024 * 1024;
    const maxVideoSize = 50 * 1024 * 1024;
    const allowedImageMimeTypes = new Set([
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
    ]);
    const allowedVideoMimeTypes = new Set([
      "video/mp4",
      "video/webm",
      "video/quicktime",
    ]);

    if (files.length > MAX_FILES_PER_UPLOAD) {
      showToast(
        `You can upload a maximum of ${MAX_FILES_PER_UPLOAD} files at a time.`,
        "error",
      );
      return;
    }

    // Validate files
    const validFiles = files.filter((file) => {
      const isImage = file.type.startsWith("image/");
      const isVideo = file.type.startsWith("video/");
      const lowerName = file.name.toLowerCase();
      const hasAllowedImageExt =
        lowerName.endsWith(".jpg") ||
        lowerName.endsWith(".jpeg") ||
        lowerName.endsWith(".png") ||
        lowerName.endsWith(".webp");
      const hasAllowedVideoExt =
        lowerName.endsWith(".mp4") ||
        lowerName.endsWith(".webm") ||
        lowerName.endsWith(".mov");
      if (!isImage && !isVideo) return false;
      if (isImage && !(allowedImageMimeTypes.has(file.type) || hasAllowedImageExt))
        return false;
      if (isVideo && !(allowedVideoMimeTypes.has(file.type) || hasAllowedVideoExt))
        return false;
      if (isImage && file.size > maxImageSize) return false;
      if (isVideo && file.size > maxVideoSize) return false;
      return true;
    });

    if (validFiles.length === 0) {
      showToast(
        `No valid files selected. Images: jpg/jpeg/png/webp up to 5 MB. Videos: mp4/webm/mov up to 50 MB. Max ${MAX_FILES_PER_UPLOAD} files per upload.`,
        "error",
      );
      return;
    }

    try {
      setIsUploading(true);
      // Upload either to hotel or to a specific room based on context
      let responses;
      if (uploadRoomKey) {
        responses = await adminService.uploadRoomMedia(hotelId, uploadRoomKey, validFiles);
      } else {
        responses = await adminService.uploadHotelMedia(hotelId, validFiles);
      }

      const uploadResults = responses.map((item, index) => ({
        item,
        file: validFiles[index],
      }));
      const successfulUploads = uploadResults.filter(({ item }) => !item.duplicate);
      const duplicateUploads = uploadResults.filter(({ item }) => item.duplicate);

      if (duplicateUploads.length > 0) {
        const duplicateFiles = duplicateUploads
          .filter(({ file }) => !!file)
          .map(({ file }) => ({
            name: file.name,
            sizeMb: (file.size / (1024 * 1024)).toFixed(2),
          }));

        setDuplicateUploadError({
          message:
            duplicateUploads.length === 1
              ? "Duplicate image detected. This file already exists."
              : `${duplicateUploads.length} duplicate images detected. These files already exist.`,
          files: duplicateFiles,
        });
      }

      if (successfulUploads.length > 0) {
        showToast(
          `${successfulUploads.length} media file(s) uploaded successfully`,
          "success",
        );
        setShowUploadModal(false);

        const successfulResponses = successfulUploads.map(({ item }) => item);

        // Immediate UI sync for room uploads (avoid waiting for refetch/refresh)
        if (uploadRoomKey) {
          const room = resolveRoomByIdentifier(uploadRoomKey);
          if (room) {
            const optimisticItems: MediaFile[] = successfulResponses.map(
              (res, index) => ({
                imageId: res.imageId,
                imageUrl: res.imageUrl,
                thumbnailUrl: res.imageUrl,
                category: null,
                sortOrder: Date.now() + index,
                roomId: room.roomId,
                roomKey: room.roomKey ?? uploadRoomKey,
                roomName: room.roomName,
                cover: false,
              }),
            );
            setRoomMediaMap((prev) => {
              const existing = prev[room.roomId] || [];
              const existingIds = new Set(existing.map((item) => item.imageId));
              const merged = [
                ...existing,
                ...optimisticItems.filter((item) => !existingIds.has(item.imageId)),
              ];
              return { ...prev, [room.roomId]: merged };
            });
          }
        }
      }

      // Always refresh server state after upload so room section updates without page refresh.
      if (successfulUploads.length > 0) {
        await loadHotelMedia({ refresh: true });
      }
    } catch (error: any) {
      console.error("Error uploading media:", error);
      const message =
        error?.response?.data?.message ||
        error?.data?.message ||
        error?.message ||
        "Failed to upload media";
      showToast(message, "error");
    } finally {
      setIsUploading(false);
    }
  };

  const handleAssignTag = async (imageId: number, tag: MediaTag | "") => {
    try {
      setIsProcessing(true);
      await adminService.assignMediaTag(hotelId, imageId, {
        category: tag || "",
      });
      showToast("Tag assigned successfully", "success");
      setShowTagModal(false);
      setSelectedMedia(null);
      await loadHotelMedia({ refresh: true });
    } catch (error) {
      console.error("Error assigning tag:", error);
      showToast("Failed to assign tag", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAssignTagBulk = async (imageIds: number[], tag: MediaTag | "") => {
    if (imageIds.length === 0) return;
    try {
      setIsProcessing(true);
      await adminService.assignMediaTagBulk(hotelId, {
        imageIds,
        category: tag || "",
      });
      showToast(`Tag assigned to ${imageIds.length} item(s)`, "success");
      setShowTagModal(false);
      setSelectedImageIds(new Set());
      await loadHotelMedia({ refresh: true });
    } catch (error) {
      console.error("Error assigning tag in bulk:", error);
      showToast("Failed to assign tag", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleSelectImage = (imageId: number) => {
    setSelectedImageIds((prev) => {
      const next = new Set(prev);
      if (next.has(imageId)) next.delete(imageId);
      else next.add(imageId);
      return next;
    });
  };

  const handleAssignToHotel = async (imageId: number) => {
    try {
      setIsProcessing(true);
      // PUT /hotel/{hotelId}/media/{imageId}/assign-hotel
      await adminService.assignMediaToHotel(hotelId, imageId);
      showToast("Media assigned to hotel successfully", "success");
      await loadHotelMedia({ refresh: true });
    } catch (error) {
      console.error("Error assigning media to hotel:", error);
      showToast("Failed to assign media to hotel", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAssignToRoom = async (imageIds: number[], roomIdentifier: string) => {
    if (imageIds.length === 0) return;
    const assigned: number[] = [];
    try {
      setIsProcessing(true);
      for (const imageId of imageIds) {
        await adminService.assignMediaToRoom(hotelId, imageId, {
          roomKey: roomIdentifier,
        });
        assigned.push(imageId);
      }
      showToast(
        assigned.length === 1
          ? "Media assigned to room successfully"
          : `${assigned.length} photos assigned to room`,
        "success",
      );
    } catch (error) {
      console.error("Error assigning media to room:", error);
      showToast(
        assigned.length > 0
          ? `${assigned.length} assigned before the rest failed`
          : "Failed to assign media to room",
        "error",
      );
    } finally {
      const room = resolveRoomByIdentifier(roomIdentifier);
      if (room && assigned.length > 0) {
        setRoomMediaMap((prev) => {
          const existing = prev[room.roomId] || [];
          const existingIds = new Set(existing.map((item) => item.imageId));
          const additions = assigned
            .map((imageId) => hotelMedia.find((item) => item.imageId === imageId))
            .filter((item): item is MediaFile => !!item && !existingIds.has(item.imageId))
            .map((source) => ({
              ...source,
              roomId: room.roomId,
              roomKey: room.roomKey ?? roomIdentifier,
              roomName: room.roomName,
            }));
          if (additions.length === 0) return prev;
          return { ...prev, [room.roomId]: [...existing, ...additions] };
        });
        await loadHotelMedia({ refresh: true });
      }
      setIsProcessing(false);
    }
  };

  const handleDetach = async (imageId: number, roomId?: string) => {
    try {
      setIsProcessing(true);
      // PUT /hotel/{hotelId}/media/{imageId}/detach
      await adminService.detachMedia(hotelId, imageId);
      showToast("Media detached successfully", "success");
      await loadHotelMedia({ refresh: true });
    } catch (error) {
      console.error("Error detaching media:", error);
      showToast("Failed to detach media", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSetCover = async (imageId: number) => {
    const media = hotelMedia.find((item) => item.imageId === imageId);
    if (
      media &&
      (isVideoMediaUrl(media.imageUrl) || isVideoMediaUrl(media.thumbnailUrl))
    ) {
      showToast("Only images can be set as cover", "error");
      return;
    }

    try {
      setIsProcessing(true);
      // PUT /hotel/{hotelId}/media/{imageId}/cover
      await adminService.setMediaCover(hotelId, imageId);
      showToast("Cover image set successfully", "success");
      await loadHotelMedia({ refresh: true });
    } catch (error) {
      console.error("Error setting cover:", error);
      showToast("Failed to set cover image", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReorder = async (imageId: number, direction: "up" | "down", orderedList: MediaFile[]) => {
    try {
      setIsProcessing(true);
      const currentIndex = orderedList.findIndex(m => m.imageId === imageId);
      if (currentIndex === -1) return;

      const newIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
      if (newIndex < 0 || newIndex >= orderedList.length) return;

      const reordered = [...orderedList];
      const [removed] = reordered.splice(currentIndex, 1);
      reordered.splice(newIndex, 0, removed);

      const items = reordered.map((m, i) => ({ imageId: m.imageId, sortOrder: i + 1 }));
      await adminService.reorderMedia(hotelId, { items });

      await loadHotelMedia({ refresh: true });
    } catch (error) {
      console.error("Error reordering media:", error);
      showToast("Failed to reorder media", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDragStart = (e: React.DragEvent, imageId: number) => {
    setDraggedImageId(imageId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("application/json", JSON.stringify({ imageId }));
    e.dataTransfer.setData("text/plain", String(imageId));
  };

  const handleDragOver = (e: React.DragEvent, imageId: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (draggedImageId !== null && draggedImageId !== imageId) {
      setDragOverImageId(imageId);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    const related = e.relatedTarget as Node | null;
    if (!related || !e.currentTarget.contains(related)) {
      setDragOverImageId(null);
    }
  };

  const handleDrop = async (
    e: React.DragEvent,
    targetItem: MediaFile,
    orderedList: MediaFile[],
    roomId?: string
  ) => {
    e.preventDefault();
    setDragOverImageId(null);
    setDraggedImageId(null);
    let payload: { imageId: number } | null = null;
    try {
      const raw = e.dataTransfer.getData("application/json");
      if (raw) payload = JSON.parse(raw) as { imageId: number };
      else payload = { imageId: Number(e.dataTransfer.getData("text/plain")) };
    } catch {
      return;
    }
    const draggedImageIdVal = payload.imageId;
    if (draggedImageIdVal === targetItem.imageId || isProcessing) return;

    const draggedIndex = orderedList.findIndex((m) => m.imageId === draggedImageIdVal);
    const targetIndex = orderedList.findIndex((m) => m.imageId === targetItem.imageId);
    if (draggedIndex === -1 || targetIndex === -1) return;

    try {
      setIsProcessing(true);
      const reordered = [...orderedList];
      const [removed] = reordered.splice(draggedIndex, 1);
      reordered.splice(targetIndex, 0, removed);
      const items = reordered.map((m, i) => ({ imageId: m.imageId, sortOrder: i + 1 }));
      await adminService.reorderMedia(hotelId, { items });
      showToast("Order updated", "success");
      await loadHotelMedia({ refresh: true });
    } catch (error) {
      console.error("Error reordering media:", error);
      showToast("Failed to reorder media", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDragEnd = () => {
    setDraggedImageId(null);
    setDragOverImageId(null);
  };

  const getUnassignedMedia = () => {
    return hotelMedia.filter((item) => !item.roomId && !item.cover);
  };

  const hotelTabActive = activeTab === "hotel";
  const hotelLevelImages = hotelMedia.filter(isHotelLevelImage);
  const hasCoverImage = hotelMedia.some(
    (item) => item.cover && !item.roomId && !isMediaVideoItem(item),
  );
  const showMissingCoverWarning =
    hotelTabActive && !isLoading && hotelLevelImages.length > 0 && !hasCoverImage;

  return (
    <>
      <Toast
        message={toast.message}
        type={toast.type}
        isVisible={toast.isVisible}
        onClose={hideToast}
      />
      
      <div className="overflow-hidden rounded-2xl border border-[#2f3d95]/20 bg-gradient-to-br from-white via-[#f8faff] to-[#eef2ff]/50 shadow-[0_8px_30px_rgba(47,61,149,0.1)] ring-1 ring-[#2f3d95]/10">
        {/* Tabs + toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2f3d95]/10 bg-gradient-to-r from-[#eef2ff] via-[#f5f3ff] to-cyan-50/80 px-3 py-3 sm:px-4">
          <div className="inline-flex rounded-lg bg-white/80 p-1 shadow-sm ring-1 ring-[#2f3d95]/15 backdrop-blur-sm">
            <button
              type="button"
              role="tab"
              aria-selected={hotelTabActive}
              onClick={() => setActiveTab("hotel")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all",
                hotelTabActive
                  ? "bg-[#2f3d95] text-white shadow-md shadow-[#2f3d95]/30"
                  : "text-slate-600 hover:bg-[#eef2ff] hover:text-[#2f3d95]",
              )}
            >
              <Building2 className="h-3.5 w-3.5" />
              Hotel
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!hotelTabActive}
              onClick={() => setActiveTab("rooms")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all",
                !hotelTabActive
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/25"
                  : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-700",
              )}
            >
              <BedDouble className="h-3.5 w-3.5" />
              Rooms
            </button>
          </div>

          {hotelTabActive ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#2f3d95]/10 px-2.5 py-0.5 text-xs font-semibold text-[#2f3d95]">
                {hotelMedia.length} item{hotelMedia.length === 1 ? "" : "s"}
              </span>
              <Button
                onClick={() => {
                  setSelectionMode((m) => !m);
                  if (selectionMode) setSelectedImageIds(new Set());
                }}
                variant={selectionMode ? "primary" : "outline"}
                size="sm"
                className="gap-1.5"
              >
                {selectionMode ? (
                  <CheckSquare className="h-3.5 w-3.5" />
                ) : (
                  <Square className="h-3.5 w-3.5" />
                )}
                {selectionMode ? "Cancel" : "Select"}
              </Button>
              {selectionMode && selectedImageIds.size > 0 ? (
                <Button
                  onClick={() => {
                    setSelectedMedia(null);
                    setShowTagModal(true);
                  }}
                  variant="primary"
                  size="sm"
                  className="gap-1.5 bg-[#2f3d95] hover:bg-[#263578]"
                >
                  <Tag className="h-3.5 w-3.5" />
                  Tag ({selectedImageIds.size})
                </Button>
              ) : null}
              <Button
                onClick={() => {
                  setUploadRoomKey(null);
                  setShowUploadModal(true);
                }}
                variant="primary"
                size="sm"
                className="gap-1.5 bg-[#2f3d95] hover:bg-[#263578]"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload
              </Button>
            </div>
          ) : (
            <span className="rounded-full bg-emerald-600/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              {rooms.length} room{rooms.length === 1 ? "" : "s"}
            </span>
          )}
        </div>

        {/* Hotel Media */}
        {hotelTabActive && (
          <div className="bg-gradient-to-b from-[#f8faff]/90 to-white p-4 sm:p-5">
              {showMissingCoverWarning ? (
                <p
                  role="alert"
                  className="mb-4 border-b-2 border-red-300 pb-2 text-sm font-medium text-red-600"
                >
                  No cover photo selected. On any hotel photo below, click{" "}
                  <span className="font-semibold">Set as cover</span> or choose{" "}
                  <span className="font-semibold">Set as cover photo</span> from
                  the menu (⋮). This image is shown in search and listings.
                </p>
              ) : null}
              {isLoading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-[#2f3d95]" />
                  Loading media...
                </div>
              ) : hotelMedia.length === 0 ? (
                <div className="flex flex-col items-center rounded-xl border border-dashed border-[#2f3d95]/25 bg-[#eef2ff]/40 px-6 py-12 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2f3d95] to-indigo-500 text-white shadow-lg shadow-[#2f3d95]/25">
                    <Camera className="h-6 w-6" />
                  </div>
                  <p className="font-medium text-slate-800">No hotel media yet</p>
                  <p className="mt-1 text-sm text-slate-500">
                    Use <span className="font-medium">Upload</span> above to add
                    photos or videos.
                  </p>
                </div>
              ) : (
                (() => {
                  const sortedHotel = [...hotelMedia].sort((a, b) => a.sortOrder - b.sortOrder);
                  return (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                      {sortedHotel.map((item, index) => {
                        const isSelected = selectedImageIds.has(item.imageId);
                        return (
                          <div
                            key={item.imageId}
                            draggable={!selectionMode}
                            onDragStart={selectionMode ? undefined : (e) => handleDragStart(e, item.imageId)}
                            onDragOver={selectionMode ? undefined : (e) => handleDragOver(e, item.imageId)}
                            onDragLeave={selectionMode ? undefined : handleDragLeave}
                            onDrop={selectionMode ? undefined : (e) => handleDrop(e, item, sortedHotel)}
                            onDragEnd={selectionMode ? undefined : handleDragEnd}
                            onClick={selectionMode ? () => toggleSelectImage(item.imageId) : undefined}
                            role={selectionMode ? "button" : undefined}
                            className={cn(
                              "relative rounded-xl transition-all duration-150 ring-2 ring-white shadow-md shadow-[#2f3d95]/5",
                              !selectionMode && "cursor-grab active:cursor-grabbing hover:shadow-lg hover:shadow-[#2f3d95]/15 hover:ring-[#2f3d95]/20",
                              selectionMode && "cursor-pointer",
                              draggedImageId === item.imageId && "opacity-50 scale-95",
                              dragOverImageId === item.imageId && "ring-2 ring-[#2f3d95] ring-offset-2",
                              selectionMode && isSelected && "ring-2 ring-[#2f3d95] ring-offset-2",
                              item.cover &&
                                !isVideoMediaUrl(item.imageUrl) &&
                                !isVideoMediaUrl(item.thumbnailUrl) &&
                                "ring-2 ring-amber-400 ring-offset-1",
                            )}
                          >
                            {selectionMode && (
                              <div className="absolute top-2 left-2 z-20">
                                <div className={cn(
                                  "w-6 h-6 rounded border-2 flex items-center justify-center bg-white/90",
                                  isSelected ? "border-blue-600 bg-blue-600" : "border-gray-400"
                                )}>
                                  {isSelected && <Check className="w-4 h-4 text-white" />}
                                </div>
                              </div>
                            )}
                            <MediaItem
                              item={item}
                              onDetach={() => handleDetach(item.imageId)}
                              onSetCover={
                                isVideoMediaUrl(item.imageUrl) ||
                                isVideoMediaUrl(item.thumbnailUrl)
                                  ? undefined
                                  : () => handleSetCover(item.imageId)
                              }
                              onAssignTag={() => {
                                setSelectedImageIds(new Set());
                                setSelectedMedia(item);
                                setShowTagModal(true);
                              }}
                              onMoveUp={() => handleReorder(item.imageId, "up", sortedHotel)}
                              onMoveDown={() => handleReorder(item.imageId, "down", sortedHotel)}
                              canMoveUp={index > 0}
                              canMoveDown={index < sortedHotel.length - 1}
                              showActions={!selectionMode}
                              isProcessing={isProcessing}
                            />
                          </div>
                        );
                      })}
                    </div>
                  );
                })()
              )}
          </div>
        )}

        {/* Room Media */}
        {activeTab === "rooms" && (
          <div className="bg-gradient-to-b from-emerald-50/40 to-white p-3 sm:p-4">
            {isLoadingRooms ? (
              <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                Loading rooms...
              </div>
            ) : rooms.length === 0 ? (
              <div className="flex flex-col items-center rounded-xl border border-dashed border-emerald-300/50 bg-emerald-50/50 px-6 py-10 text-center">
                <BedDouble className="mb-2 h-8 w-8 text-emerald-400" />
                <p className="text-sm font-medium text-slate-700">No rooms yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Add rooms first, then assign photos to each room.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {rooms.map((room) => {
                  const isExpanded = expandedRooms.has(room.roomId);
                  const roomMedia = roomMediaMap[room.roomId] || [];

                  return (
                    <article
                      key={room.roomId}
                      className={cn(
                        "overflow-hidden rounded-xl border bg-white shadow-sm transition-shadow",
                        isExpanded
                          ? "border-emerald-200/80 shadow-emerald-100/50 ring-1 ring-emerald-100"
                          : "border-slate-200/90 hover:border-emerald-200/60 hover:shadow-md",
                      )}
                    >
                      <button
                        type="button"
                        data-readonly-allow="true"
                        onClick={() => handleToggleRoom(room.roomId)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50/80"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700 ring-1 ring-sky-100">
                            <BedDouble className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {room.roomName}
                            </p>
                            <p className="text-xs text-slate-500">
                              {roomMedia.length} photo
                              {roomMedia.length === 1 ? "" : "s"}
                              {isExpanded ? " · expanded" : " · click to manage"}
                            </p>
                          </div>
                        </div>
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                        ) : (
                          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                        )}
                      </button>

                      {isExpanded ? (
                        <div className="border-t border-emerald-100/80 bg-gradient-to-b from-emerald-50/50 to-white px-4 py-3">
                          <div className="mb-3 flex flex-wrap items-center gap-2">
                            <Button
                              onClick={() => {
                                setUploadRoomKey(room.roomKey || room.roomId);
                                setShowUploadModal(true);
                              }}
                              variant="primary"
                              size="sm"
                              className="gap-1.5 bg-[#2f3d95] hover:bg-[#263578]"
                            >
                              <Upload className="h-3.5 w-3.5" />
                              Upload
                            </Button>
                            <Button
                              onClick={() => {
                                setSelectionMode((m) => !m);
                                if (selectionMode) {
                                  setSelectedImageIds(new Set());
                                }
                              }}
                              variant={selectionMode ? "primary" : "outline"}
                              size="sm"
                              className="gap-1.5"
                            >
                              {selectionMode ? (
                                <CheckSquare className="h-3.5 w-3.5" />
                              ) : (
                                <Square className="h-3.5 w-3.5" />
                              )}
                              {selectionMode ? "Cancel" : "Select"}
                            </Button>
                            {selectionMode && selectedImageIds.size > 0 ? (
                              <Button
                                onClick={() => {
                                  const sortedRoom = [...roomMedia].sort(
                                    (a, b) => a.sortOrder - b.sortOrder,
                                  );
                                  const onlyThisRoom = sortedRoom
                                    .filter((item) =>
                                      selectedImageIds.has(item.imageId),
                                    )
                                    .map((item) => item.imageId);
                                  if (onlyThisRoom.length === 0) return;
                                  setSelectedMedia(null);
                                  setSelectedImageIds(new Set(onlyThisRoom));
                                  setShowTagModal(true);
                                }}
                                variant="primary"
                                size="sm"
                                className="gap-1.5 bg-[#2f3d95] hover:bg-[#263578]"
                              >
                                <Tag className="h-3.5 w-3.5" />
                                Tag
                              </Button>
                            ) : null}
                            <Button
                              onClick={() => {
                                setSelectedRoomId(room.roomKey || room.roomId);
                                setShowAssignModal(true);
                              }}
                              variant="outline"
                              size="sm"
                              className="gap-1.5"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Assign from hotel
                            </Button>
                          </div>
                          {roomMedia.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-8 text-center">
                              <p className="text-sm font-medium text-slate-700">
                                No photos for this room
                              </p>
                              <p className="mt-1 text-xs text-slate-500">
                                Use <span className="font-medium">Upload</span> or{" "}
                                <span className="font-medium">Assign from hotel</span>{" "}
                                above.
                              </p>
                            </div>
                          ) : (
                            (() => {
                              const sortedRoom = [...roomMedia].sort(
                                (a, b) => a.sortOrder - b.sortOrder
                              );
                              return (
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                                  {sortedRoom.map((item) => {
                                    const isSelected = selectedImageIds.has(item.imageId);
                                    return (
                                      <div
                                        key={item.imageId}
                                        draggable={!selectionMode}
                                        onDragStart={
                                          selectionMode
                                            ? undefined
                                            : (e) => handleDragStart(e, item.imageId)
                                        }
                                        onDragOver={
                                          selectionMode
                                            ? undefined
                                            : (e) => handleDragOver(e, item.imageId)
                                        }
                                        onDragLeave={
                                          selectionMode ? undefined : handleDragLeave
                                        }
                                        onDrop={
                                          selectionMode
                                            ? undefined
                                            : (e) =>
                                                handleDrop(
                                                  e,
                                                  item,
                                                  sortedRoom,
                                                  room.roomId
                                                )
                                        }
                                        onDragEnd={selectionMode ? undefined : handleDragEnd}
                                        onClick={
                                          selectionMode
                                            ? () => toggleSelectImage(item.imageId)
                                            : undefined
                                        }
                                        role={selectionMode ? "button" : undefined}
                                        className={cn(
                                          "relative rounded-xl transition-all duration-150 ring-2 ring-white shadow-md shadow-emerald-900/5",
                                          !selectionMode &&
                                            "cursor-grab active:cursor-grabbing hover:shadow-lg hover:shadow-emerald-600/10 hover:ring-emerald-200/60",
                                          selectionMode && "cursor-pointer",
                                          draggedImageId === item.imageId &&
                                            "opacity-50 scale-95",
                                          dragOverImageId === item.imageId &&
                                            "ring-2 ring-emerald-500 ring-offset-2",
                                          selectionMode &&
                                            isSelected &&
                                            "ring-2 ring-emerald-500 ring-offset-2",
                                        )}
                                      >
                                        {selectionMode && (
                                          <div className="absolute top-2 left-2 z-20">
                                            <div
                                              className={cn(
                                                "w-6 h-6 rounded border-2 flex items-center justify-center bg-white/90",
                                                isSelected
                                                  ? "border-blue-600 bg-blue-600"
                                                  : "border-gray-400"
                                              )}
                                            >
                                              {isSelected && (
                                                <Check className="w-4 h-4 text-white" />
                                              )}
                                            </div>
                                          </div>
                                        )}
                                        <MediaItem
                                          item={item}
                                          onDetach={() =>
                                            handleDetach(item.imageId, room.roomId)
                                          }
                                          onAssignTag={() => {
                                            setSelectedImageIds(new Set());
                                            setSelectedMedia(item);
                                            setShowTagModal(true);
                                          }}
                                          showActions={!selectionMode}
                                          isProcessing={isProcessing}
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                              );
                            })()
                          )}
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Upload Modal */}
      {showUploadModal && (
        <UploadModal
          isOpen={showUploadModal}
          onClose={() => {
            if (isUploading) return;
            setShowUploadModal(false);
          }}
          onFilesSelect={handleFilesUpload}
          isUploading={isUploading}
        />
      )}

      {duplicateUploadError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-red-100">
            <div className="px-6 py-4 border-b border-gray-200 bg-red-50 rounded-t-2xl">
              <h3 className="text-base font-semibold text-red-700">
                Duplicate Image Detected
              </h3>
            </div>
            <div className="px-6 py-5">
              <p className="text-sm text-gray-700">{duplicateUploadError.message}</p>
              {duplicateUploadError.files.length > 0 && (
                <div className="mt-3 rounded-lg border border-red-100 bg-red-50/60 p-3">
                  <p className="text-xs font-semibold text-red-700 mb-2">
                    Duplicate files
                  </p>
                  <ul className="space-y-1.5 text-xs text-gray-700">
                    {duplicateUploadError.files.map((file, index) => (
                      <li key={`${file.name}-${index}`} className="truncate">
                        {index + 1}. {file.name} ({file.sizeMb} MB)
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="px-6 py-4 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                className="inline-flex items-center rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors"
                onClick={() => setDuplicateUploadError(null)}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assign to Room Modal */}
      {showAssignModal && selectedRoomId && (
        <AssignModal
          isOpen={showAssignModal}
          onClose={() => {
            setShowAssignModal(false);
            setSelectedRoomId(null);
          }}
          hotelMedia={getUnassignedMedia()}
          isProcessing={isProcessing}
          onAssign={(imageIds) => {
            void handleAssignToRoom(imageIds, selectedRoomId).finally(() => {
              setShowAssignModal(false);
              setSelectedRoomId(null);
            });
          }}
        />
      )}

      {/* Tag Assignment Modal (single or bulk) */}
      {showTagModal && (selectedMedia || selectedImageIds.size > 0) && (
        <TagModal
          isOpen={showTagModal}
          onClose={() => {
            setShowTagModal(false);
            setSelectedMedia(null);
            setSelectedImageIds(new Set());
          }}
          currentTag={
            selectedMedia
              ? ((selectedMedia.category as MediaTag) || "")
              : ""
          }
          title={selectedImageIds.size > 0 ? `Assign tag to ${selectedImageIds.size} item(s)` : undefined}
          onSave={(tag) => {
            if (selectedImageIds.size > 0) {
              handleAssignTagBulk(Array.from(selectedImageIds), tag);
            } else if (selectedMedia) {
              handleAssignTag(selectedMedia.imageId, tag);
            }
          }}
          isProcessing={isProcessing}
        />
      )}

    </>
  );
}

interface MediaItemProps {
  item: MediaFile;
  onDetach?: () => void;
  onSetCover?: () => void;
  onAssignTag?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  showActions?: boolean;
  isProcessing?: boolean;
}

function getMediaTagBadgeClass(category: string | null): string {
  const key = (category || "").toUpperCase();
  const tones: Record<string, string> = {
    POOL: "bg-cyan-600/95 shadow-cyan-900/20",
    EXTERIOR: "bg-indigo-600/95 shadow-indigo-900/20",
    LOBBY: "bg-violet-600/95 shadow-violet-900/20",
    RECEPTION: "bg-purple-600/95 shadow-purple-900/20",
    ROOM: "bg-[#2f3d95]/95 shadow-[#2f3d95]/30",
    BEDROOM: "bg-blue-600/95 shadow-blue-900/20",
    BATHROOM: "bg-teal-600/95 shadow-teal-900/20",
    KITCHEN: "bg-amber-600/95 shadow-amber-900/20",
    BALCONY: "bg-sky-600/95 shadow-sky-900/20",
    RESTAURANT: "bg-orange-600/95 shadow-orange-900/20",
    GYM: "bg-emerald-600/95 shadow-emerald-900/20",
    SPA: "bg-rose-600/95 shadow-rose-900/20",
    CONFERENCE: "bg-fuchsia-600/95 shadow-fuchsia-900/20",
    VIEW: "bg-amber-500/95 shadow-amber-900/20",
    OTHER: "bg-slate-600/95 shadow-slate-900/20",
  };
  return tones[key] || "bg-[#2f3d95]/95 shadow-[#2f3d95]/30";
}

function MediaItem({
  item, 
  onDetach, 
  onSetCover, 
  onAssignTag,
  onMoveUp,
  onMoveDown,
  canMoveUp = false,
  canMoveDown = false,
  showActions = false,
  isProcessing = false
}: MediaItemProps) {
  const [showMenu, setShowMenu] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const isVideo =
    isVideoMediaUrl(item.imageUrl) || isVideoMediaUrl(item.thumbnailUrl);

  useEffect(() => {
    if (!isPreviewOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsPreviewOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isPreviewOpen]);

  const openPreview = (event?: MouseEvent) => {
    event?.stopPropagation();
    setIsPreviewOpen(true);
  };

  return (
    <>
      <div className="relative group overflow-hidden rounded-xl border-2 border-white bg-slate-100 shadow-md shadow-[#2f3d95]/8 transition-all hover:shadow-lg hover:shadow-[#2f3d95]/15">
        <button
          type="button"
          className="w-full text-left"
          onClick={openPreview}
          title={isVideo ? "Preview video" : "Preview image"}
        >
          {isVideo ? (
            <div className="aspect-video relative bg-gray-900">
              {item.thumbnailUrl && !isVideoMediaUrl(item.thumbnailUrl) ? (
                <img
                  src={item.thumbnailUrl}
                  alt={item.category || "Video"}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <video
                  src={item.imageUrl}
                  muted
                  playsInline
                  preload="metadata"
                  className="h-full w-full object-cover"
                />
              )}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35">
                <Play className="h-12 w-12 text-white opacity-90" />
              </div>
            </div>
          ) : (
            <div className="aspect-square relative">
              <img
                src={item.thumbnailUrl || item.imageUrl}
                alt={item.category || "Media"}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
          )}
        </button>

        {showActions ? (
          <>
            <div className="absolute top-2 right-2 z-20">
              <DropdownMenu open={showMenu} onOpenChange={setShowMenu}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="rounded-full bg-white/90 p-1.5 shadow-md transition-colors hover:bg-white"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowMenu(true);
                    }}
                  >
                    <MoreVertical className="w-4 h-4 text-gray-700" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  {onSetCover && !item.cover && !isVideo ? (
                    <DropdownMenuItem
                      onClick={() => {
                        setShowMenu(false);
                        onSetCover();
                      }}
                      disabled={isProcessing}
                    >
                      <ImageIcon className="w-4 h-4 mr-2" />
                      Set as cover photo
                    </DropdownMenuItem>
                  ) : null}
                  {item.cover && !isVideo ? (
                    <DropdownMenuItem disabled className="text-slate-500">
                      <Check className="w-4 h-4 mr-2" />
                      Current cover photo
                    </DropdownMenuItem>
                  ) : null}
                  {onAssignTag ? (
                    <DropdownMenuItem onClick={onAssignTag}>
                      <Tag className="w-4 h-4 mr-2" />
                      Change Tag
                    </DropdownMenuItem>
                  ) : null}
                  {onMoveUp && canMoveUp ? (
                    <DropdownMenuItem onClick={onMoveUp} disabled={isProcessing}>
                      <ArrowUp className="w-4 h-4 mr-2" />
                      Move Up
                    </DropdownMenuItem>
                  ) : null}
                  {onMoveDown && canMoveDown ? (
                    <DropdownMenuItem onClick={onMoveDown} disabled={isProcessing}>
                      <ArrowDown className="w-4 h-4 mr-2" />
                      Move Down
                    </DropdownMenuItem>
                  ) : null}
                  {onDetach ? (
                    <DropdownMenuItem onClick={onDetach} className="text-red-600">
                      <Trash2 className="w-4 h-4 mr-2" />
                      Detach
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </>
        ) : null}

        {showActions && onSetCover && !item.cover && !isVideo ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onSetCover();
            }}
            disabled={isProcessing}
            className="absolute bottom-2 left-2 z-20 rounded-md border border-[#2f3d95]/35 bg-white/95 px-2 py-1 text-[10px] font-semibold text-[#2f3d95] shadow-md transition-colors hover:bg-[#eef2ff] disabled:opacity-50"
          >
            Set as cover
          </button>
        ) : null}

        <button
          type="button"
          onClick={openPreview}
          className="absolute bottom-2 right-2 z-20 rounded-md border border-gray-200 bg-white/95 p-2 text-gray-800 shadow-lg transition-colors hover:bg-white"
          title={isVideo ? "Preview video" : "Preview image"}
        >
          <Eye className="h-3.5 w-3.5" />
        </button>
        
        {item.category ? (
          <div
            className={cn(
              "absolute top-2 left-2 z-10 flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize text-white shadow-sm backdrop-blur-sm",
              getMediaTagBadgeClass(item.category),
            )}
          >
            <Tag className="h-3 w-3" />
            {item.category.replace("_", " ")}
          </div>
        ) : null}

        {item.cover && !isVideo ? (
          <div className="absolute bottom-2 left-2 z-10 flex items-center gap-1 rounded-md bg-[#2f3d95] px-2 py-1 text-[10px] font-semibold text-white shadow-sm">
            <ImageIcon className="h-3 w-3" />
            Cover photo
          </div>
        ) : null}

        {isVideo ? (
          <div className="absolute top-2 right-10 z-10 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-medium text-white">
            Video
          </div>
        ) : null}
      </div>

      {isPreviewOpen
        ? createPortal(
            <div
              className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm"
              onClick={() => setIsPreviewOpen(false)}
              role="dialog"
              aria-modal="true"
              aria-label={isVideo ? "Video preview" : "Image preview"}
            >
              <div
                className="flex h-full w-full flex-col"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-white/15 px-5 py-4 text-white">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {item.category
                        ? item.category.replace("_", " ")
                        : "Media preview"}
                    </p>
                    <p className="text-xs text-white/70">
                      {isVideo ? "Video" : "Image"} — full screen preview
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsPreviewOpen(false)}
                    className="rounded-full border border-white/25 bg-white/10 p-2 text-white hover:bg-white/20"
                    aria-label="Close preview"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="flex min-h-0 flex-1 items-center justify-center p-4 md:p-8">
                  {isVideo ? (
                    <video
                      src={item.imageUrl}
                      controls
                      autoPlay
                      className="max-h-full max-w-full rounded-lg bg-black"
                    />
                  ) : (
                    <img
                      src={item.imageUrl}
                      alt={item.category || "Media preview"}
                      className="max-h-full max-w-full object-contain"
                    />
                  )}
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

interface AssignModalProps {
  isOpen: boolean;
  onClose: () => void;
  hotelMedia: MediaFile[];
  isProcessing?: boolean;
  onAssign: (imageIds: number[]) => void;
}

function AssignModal({
  isOpen,
  onClose,
  hotelMedia,
  isProcessing = false,
  onAssign,
}: AssignModalProps) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  useEffect(() => {
    if (isOpen) setSelectedIds([]);
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleSelection = (imageId: number) => {
    if (isProcessing) return;
    setSelectedIds((prev) =>
      prev.includes(imageId)
        ? prev.filter((id) => id !== imageId)
        : [...prev, imageId],
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl m-4 max-h-[80vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between rounded-t-2xl px-6 py-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50">
          <div className="flex items-center gap-3">
            <Plus className="w-6 h-6 text-blue-600" />
            <div>
              <h2 className="text-xl font-bold text-gray-900">Assign Media to Room</h2>
              <p className="text-sm text-gray-600">
                {selectedIds.length} selected
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {hotelMedia.length === 0 ? (
            <div className="text-center text-gray-500 py-8">
              <ImageIcon className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>No media available to assign</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {hotelMedia.map((item) => {
                const imageUrl = item.thumbnailUrl || item.imageUrl;
                const isVideo =
                  isVideoMediaUrl(item.imageUrl) ||
                  isVideoMediaUrl(item.thumbnailUrl);
                const isSelected = selectedIds.includes(item.imageId);
                
                return (
                  <div
                    key={item.imageId}
                    className={cn(
                      "relative rounded-lg overflow-hidden border-2 bg-white shadow-sm transition-shadow cursor-pointer",
                      isSelected
                        ? "border-[#2f3d95] shadow-md"
                        : "border-gray-200 hover:border-[#2f3d95]/40 hover:shadow-md",
                    )}
                    onClick={() => toggleSelection(item.imageId)}
                  >
                    <div className="absolute top-2 right-2 z-20">
                      <div
                        className={cn(
                          "flex h-6 w-6 items-center justify-center rounded border-2 bg-white/90",
                          isSelected
                            ? "border-[#2f3d95] bg-[#2f3d95]"
                            : "border-gray-400",
                        )}
                      >
                        {isSelected ? <Check className="h-4 w-4 text-white" /> : null}
                      </div>
                    </div>
                    <div className="aspect-square relative bg-gray-50 overflow-hidden">
                      {!isVideo && imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={item.category || "Media"}
                          className="w-full h-full object-cover"
                          loading="lazy"
                          style={{ display: 'block' }}
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.style.display = 'none';
                            const parent = target.parentElement;
                            if (parent && !parent.querySelector('.error-placeholder')) {
                              const placeholder = document.createElement('div');
                              placeholder.className = 'error-placeholder w-full h-full flex items-center justify-center bg-gray-200';
                              placeholder.innerHTML = '<svg class="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>';
                              parent.appendChild(placeholder);
                            }
                          }}
                        />
                      ) : isVideo ? (
                        <div className="w-full h-full flex items-center justify-center bg-gray-900">
                          <Play className="w-12 h-12 text-white opacity-70" />
                        </div>
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gray-200">
                          <ImageIcon className="w-12 h-12 text-gray-400" />
                        </div>
                      )}
                    </div>
                    {item.category && (
                      <div className="absolute top-2 left-2 z-10 text-white text-xs px-2 py-1 rounded capitalize font-medium flex items-center gap-1 bg-blue-600">
                        <Tag className="w-3 h-3" />
                        {item.category.replace("_", " ")}
                      </div>
                    )}
                    {!item.category && (
                      <div className="absolute top-2 left-2 z-10 text-white text-xs px-2 py-1 rounded capitalize font-medium flex items-center gap-1 bg-gray-500">
                        <Tag className="w-3 h-3" />
                        No Tag
                      </div>
                    )}
                    {isVideo && (
                      <div className="absolute bottom-2 right-2 z-10 bg-black/70 text-white text-xs px-2 py-1 rounded">
                        Video
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-6 py-4">
          <p className="text-sm text-gray-600">
            {selectedIds.length} photo{selectedIds.length === 1 ? "" : "s"} selected
          </p>
          <div className="flex items-center gap-3">
            <Button type="button" variant="outline" onClick={onClose} disabled={isProcessing}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={selectedIds.length === 0 || isProcessing}
              onClick={() => onAssign(selectedIds)}
            >
              {isProcessing
                ? "Assigning..."
                : `Assign${selectedIds.length ? ` ${selectedIds.length}` : ""}`}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface TagModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTag: MediaTag | null | "";
  onSave: (tag: MediaTag | "") => void;
  isProcessing: boolean;
  title?: string;
}

function TagModal({ isOpen, onClose, currentTag, onSave, isProcessing, title }: TagModalProps) {
  const [selectedTag, setSelectedTag] = useState<MediaTag | "">(currentTag || "");

  useEffect(() => {
    if (isOpen) {
      setSelectedTag(currentTag || "");
    }
  }, [isOpen, currentTag]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md m-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between rounded-t-2xl px-6 py-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50">
          <div className="flex items-center gap-3">
            <Tag className="w-6 h-6 text-blue-600" />
            <h2 className="text-xl font-bold text-gray-900">{title ?? "Assign Tag"}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select Media Category
            </label>
            <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto border border-gray-200 rounded-lg p-3">
              {MEDIA_TAGS.map((tag) => {
                const isSelected = selectedTag === tag.value;
                return (
                  <button
                    key={tag.value}
                    type="button"
                    onClick={() => setSelectedTag(tag.value as MediaTag)}
                    className={cn(
                      "flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left",
                      isSelected
                        ? "bg-blue-600 text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    )}
                  >
                    {isSelected && <Check className="w-4 h-4" />}
                    <span>{tag.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
            <Button
              onClick={onClose}
              variant="outline"
            >
              Cancel
            </Button>
            <Button
              onClick={() => onSave(selectedTag)}
              variant="primary"
              disabled={isProcessing}
            >
              {isProcessing ? "Saving..." : selectedTag ? "Save Tag" : "Remove Tag"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

