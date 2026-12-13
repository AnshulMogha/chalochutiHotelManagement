import { useEffect, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { Eye, Image as ImageIcon, Play, Tag, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { isVideoMediaType } from "@/features/properties/utils/mediaPreview";
import type { MediaFile } from "./types";

interface MediaItemProps {
  item: MediaFile;
  onRemove?: (id: string) => void;
  onAssignTags?: (mediaId: number) => void;
  onSetCover?: (mediaId: number) => void;
  tagColor?: "blue" | "emerald";
  showDelete?: boolean;
}

export function MediaItem({
  item,
  onRemove,
  onAssignTags,
  onSetCover,
  tagColor = "blue",
  showDelete = false,
}: MediaItemProps) {
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const isVideo = isVideoMediaType(item.type, item.fileUrl);
  const showCoverActions = Boolean(onSetCover) && !isVideo;
  const hasBottomBar = showCoverActions || Boolean(onAssignTags);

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
      <div
        className={cn(
          "relative aspect-square w-full overflow-hidden rounded-lg border bg-gray-100 shadow-sm transition-shadow hover:shadow-md",
          item.cover && !isVideo
            ? "border-amber-400 ring-2 ring-amber-300/80"
            : "border-gray-200",
        )}
      >
        <button
          type="button"
          className="absolute inset-0 z-0 block h-full w-full text-left"
          onClick={openPreview}
          title={isVideo ? "Preview video" : "Preview image"}
        >
          {isVideo ? (
            <>
              <video
                src={item.fileUrl}
                muted
                playsInline
                preload="metadata"
                className="h-full w-full object-cover bg-gray-900"
              />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35">
                <Play className="h-10 w-10 text-white opacity-90" />
              </div>
            </>
          ) : (
            <img
              src={item.fileUrl}
              alt={item.tag}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          )}
        </button>

        {showDelete && onRemove ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onRemove(item.mediaId.toString());
            }}
            className="absolute right-1.5 top-1.5 z-30 rounded-md border border-red-200/90 bg-white/95 p-1 text-red-600 shadow-sm transition-colors hover:bg-red-50"
            title="Remove"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        ) : null}

        {item.tag && item.tag !== "" ? (
          <div
            className={cn(
              "absolute left-1.5 top-1.5 z-20 flex max-w-[70%] items-center gap-0.5 truncate rounded px-1.5 py-0.5 text-[10px] font-medium capitalize text-white",
              tagColor === "blue" ? "bg-blue-600" : "bg-emerald-600",
            )}
          >
            <Tag className="h-2.5 w-2.5 shrink-0" />
            <span className="truncate">{item.tag.replace("_", " ")}</span>
          </div>
        ) : (
          <div
            className={cn(
              "absolute left-1.5 top-1.5 z-20 flex items-center gap-0.5 rounded border border-gray-300 bg-gray-200/95 px-1.5 py-0.5 text-[10px] font-medium text-gray-600",
              onAssignTags &&
                "cursor-pointer transition-colors hover:border-blue-500 hover:bg-blue-50",
            )}
            onClick={
              onAssignTags ? () => onAssignTags(item.mediaId) : undefined
            }
            title={onAssignTags ? "Click to assign tags" : undefined}
          >
            <Tag className="h-2.5 w-2.5" />
            No Tag
          </div>
        )}

        {isVideo ? (
          <div
            className={cn(
              "absolute z-20 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white",
              showDelete && onRemove ? "right-1.5 top-9" : "right-1.5 top-1.5",
            )}
          >
            Video
          </div>
        ) : null}

        {hasBottomBar ? (
          <div className="absolute bottom-0 left-0 right-0 z-30 flex items-center gap-1 bg-gradient-to-t from-black/80 via-black/55 to-transparent px-1.5 pb-1.5 pt-5">
            {showCoverActions && !item.cover ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onSetCover?.(item.mediaId);
                }}
                className="min-w-0 flex-1 rounded bg-white/95 px-1.5 py-1 text-[10px] font-semibold text-blue-800 shadow-sm hover:bg-white"
              >
                Set as cover
              </button>
            ) : null}
            {showCoverActions && item.cover ? (
              <span className="flex min-w-0 flex-1 items-center justify-center gap-0.5 rounded bg-blue-600 px-1.5 py-1 text-[10px] font-semibold text-white">
                <ImageIcon className="h-2.5 w-2.5 shrink-0" />
                Cover
              </span>
            ) : null}
            <button
              type="button"
              onClick={openPreview}
              className="shrink-0 rounded bg-white/95 p-1 text-gray-800 shadow-sm hover:bg-white"
              title="Preview"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
            {onAssignTags ? (
              <button
                type="button"
                onClick={() => onAssignTags(item.mediaId)}
                className="shrink-0 rounded bg-blue-600 px-2 py-1 text-[10px] font-medium text-white hover:bg-blue-700"
              >
                Tag
              </button>
            ) : null}
          </div>
        ) : (
          <button
            type="button"
            onClick={openPreview}
            className="absolute bottom-1.5 right-1.5 z-30 rounded-md border border-gray-200 bg-white/95 p-1.5 text-gray-800 shadow-md hover:bg-white"
            title="Preview"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
        )}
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
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-white/15 px-5 py-4 text-white">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {item.tag && item.tag !== ""
                        ? item.tag.replace("_", " ")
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
                      src={item.fileUrl}
                      controls
                      autoPlay
                      className="max-h-full max-w-full rounded-lg bg-black"
                    />
                  ) : (
                    <img
                      src={item.fileUrl}
                      alt={item.tag || "Preview"}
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