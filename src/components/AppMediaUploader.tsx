import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Trash2, UploadCloud } from 'lucide-react';

interface AppMediaUploaderProps {
  adminToken: string;
  thumbnailUrl: string;
  screenshots: string[];
  onThumbnailChange: (url: string) => void;
  onScreenshotsChange: (urls: string[]) => void;
}

export function AppMediaUploader({
  adminToken,
  thumbnailUrl,
  screenshots,
  onThumbnailChange,
  onScreenshotsChange,
}: AppMediaUploaderProps) {
  const thumbInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  async function uploadSingleFile(file: File): Promise<string | null> {
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Ukuran gambar melebihi batas 5 MB.');
      return null;
    }
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: formData,
    });
    const data = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      setErrorMsg(data.error || 'Gagal mengunggah gambar.');
      return null;
    }
    return data.url;
  }

  async function handleThumbnailSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    setUploading(true);
    try {
      const url = await uploadSingleFile(files[0]);
      if (url) onThumbnailChange(url);
    } finally {
      setUploading(false);
    }
  }

  async function handleGallerySelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const url = await uploadSingleFile(file);
        if (url) uploaded.push(url);
      }
      if (uploaded.length > 0) {
        onScreenshotsChange([...screenshots, ...uploaded]);
      }
    } finally {
      setUploading(false);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    void handleGallerySelected(e.dataTransfer.files);
  }

  function moveScreenshot(index: number, direction: -1 | 1) {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= screenshots.length) return;
    const copy = [...screenshots];
    const [item] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, item);
    onScreenshotsChange(copy);
  }

  function removeScreenshot(index: number) {
    onScreenshotsChange(screenshots.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="rounded-2xl border border-[#FAD2DC] bg-[#FFE8EE] px-4 py-2.5 text-xs font-semibold text-[#D92B4B]">
          {errorMsg}
        </div>
      )}

      <div>
        <label className="block text-xs font-bold text-[#2B1B22]">Thumbnail Utama (Rasio 16:10)</label>
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <div className="h-24 w-38 overflow-hidden rounded-2xl border border-[#FAD2DC] bg-[#FFE8EE]">
            {thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt="Thumbnail aplikasi"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-[#8C6D78]">Belum ada</div>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <input
              ref={thumbInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e: ChangeEvent<HTMLInputElement>) => void handleThumbnailSelected(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => thumbInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-full border border-[#FAD2DC] bg-white px-4 py-2 text-xs font-bold text-[#2B1B22] transition-colors hover:bg-[#FFE8EE] disabled:opacity-50"
            >
              <UploadCloud className="h-3.5 w-3.5 text-[#D92B4B]" aria-hidden="true" />
              {uploading ? 'Mengunggah...' : 'Unggah Thumbnail'}
            </button>
            <input
              type="text"
              value={thumbnailUrl}
              onChange={(e) => onThumbnailChange(e.target.value)}
              placeholder="/src/assets/images/..."
              aria-label="URL Thumbnail Utama"
              className="w-64 rounded-full border border-[#FAD2DC] bg-[#FFFDF9] px-3.5 py-1.5 text-xs text-[#2B1B22] focus:border-[#D92B4B] focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-[#2B1B22]">Galeri Screenshot (Multi-Upload &amp; Geser Urutan)</label>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={`mt-2 rounded-2xl border-2 border-dashed p-5 text-center transition-colors ${
            dragOver ? 'border-[#D92B4B] bg-[#FFE8EE]' : 'border-[#FAD2DC] bg-[#FFFDF9]'
          }`}
        >
          <input
            ref={galleryInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e: ChangeEvent<HTMLInputElement>) => void handleGallerySelected(e.target.files)}
            className="hidden"
          />
          <ImagePlus className="mx-auto h-6 w-6 text-[#D92B4B]" aria-hidden="true" />
          <p className="mt-1.5 text-xs text-[#8C6D78]">
            Seret &amp; lepaskan gambar ke sini, atau{' '}
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="font-bold text-[#D92B4B] underline"
            >
              pilih beberapa berkas
            </button>{' '}
            (JPEG, PNG, WebP, GIF maks 5 MB)
          </p>
        </div>

        {screenshots.length > 0 && (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {screenshots.map((url, idx) => (
              <div key={`${url}-${idx}`} className="overflow-hidden rounded-2xl border border-[#FAD2DC] bg-white">
                <img
                  src={url}
                  alt={`Screenshot ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveScreenshot(idx, -1)}
                      aria-label={`Geser screenshot ${idx + 1} ke kiri`}
                      className="rounded-full p-1 text-[#8C6D78] hover:bg-[#FFE8EE] disabled:opacity-30"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === screenshots.length - 1}
                      onClick={() => moveScreenshot(idx, 1)}
                      aria-label={`Geser screenshot ${idx + 1} ke kanan`}
                      className="rounded-full p-1 text-[#8C6D78] hover:bg-[#FFE8EE] disabled:opacity-30"
                    >
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeScreenshot(idx)}
                    aria-label={`Hapus screenshot ${idx + 1}`}
                    className="rounded-full p-1 text-[#D92B4B] hover:bg-[#FFE8EE]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
