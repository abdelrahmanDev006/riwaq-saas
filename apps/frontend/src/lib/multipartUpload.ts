import axios from "axios";
import api, { getApiBaseUrl } from "./api";

export interface MultipartUploadOptions {
  courseId: string;
  file: File;
  fileType: string;
  onProgress?: (progress: { percent: number; loaded: number; total: number }) => void;
  concurrency?: number;
  chunkSize?: number;
}

export interface MultipartUploadResult {
  key: string;
}

const DEFAULT_CHUNK_SIZE = 10 * 1024 * 1024; // 10 MB chunks
const DEFAULT_CONCURRENCY = 3; // 3 concurrent chunk uploads

export async function uploadVideoMultipart({
  courseId,
  file,
  fileType,
  onProgress,
  concurrency = DEFAULT_CONCURRENCY,
  chunkSize = DEFAULT_CHUNK_SIZE,
}: MultipartUploadOptions): Promise<MultipartUploadResult> {
  const totalSize = file.size;

  // 1. If file is smaller than 10MB, direct presigned upload is faster & simpler
  if (totalSize <= chunkSize) {
    const presignRes = await api.post("/uploads/presigned-video-url", {
      courseId,
      fileName: file.name,
      fileType,
      fileSize: totalSize,
    });

    const { uploadUrl, key } = presignRes.data;

    // The development upload endpoint lives on our API and requires cookies
    // and CSRF. Presigned object-storage URLs must never receive API secrets.
    const configuredBase = api.defaults.baseURL;
    const apiBase = new URL(configuredBase?.includes('localhost:4000')
      ? getApiBaseUrl() : configuredBase || getApiBaseUrl());
    const destination = new URL(uploadUrl);
    const isApiUpload = destination.origin === apiBase.origin &&
      destination.pathname === `${apiBase.pathname.replace(/\/$/, '')}/uploads/local-direct-upload`;
    const upload = isApiUpload ? api.put.bind(api) : axios.put.bind(axios);

    await upload(uploadUrl, file, {
      withCredentials: isApiUpload,
      headers: { "Content-Type": fileType },
      onUploadProgress: (e) => {
        if (e.total && onProgress) {
          const percent = Math.round((e.loaded * 100) / e.total);
          onProgress({ percent, loaded: e.loaded, total: e.total });
        }
      },
    });

    return { key };
  }

  // 2. Initiate S3 Multipart Upload Session
  const initRes = await api.post("/uploads/multipart/initiate", {
    courseId,
    fileName: file.name,
    fileType,
    fileSize: totalSize,
  });

  const { uploadId, key } = initRes.data;

  // 3. Calculate parts count & presign all part URLs in one call
  const totalParts = Math.ceil(totalSize / chunkSize);
  const presignPartsRes = await api.post("/uploads/multipart/presign-parts", {
    key,
    uploadId,
    partsCount: totalParts,
  });

  const partUrls: { partNumber: number; uploadUrl: string }[] = presignPartsRes.data.parts;
  const partMap = new Map(partUrls.map((p) => [p.partNumber, p.uploadUrl]));

  // 4. Progress tracker for each chunk
  const loadedPerPart = new Array<number>(totalParts).fill(0);
  const updateOverallProgress = () => {
    if (!onProgress) return;
    const totalLoaded = loadedPerPart.reduce((acc, curr) => acc + curr, 0);
    const percent = Math.min(99, Math.round((totalLoaded * 100) / totalSize));
    onProgress({ percent, loaded: totalLoaded, total: totalSize });
  };

  // 5. Upload chunks concurrently with worker pool
  const completedParts: { PartNumber: number; ETag: string }[] = [];
  const partQueue = Array.from({ length: totalParts }, (_, i) => i + 1);

  const uploadChunk = async (partNumber: number, retryCount = 0): Promise<void> => {
    const start = (partNumber - 1) * chunkSize;
    const end = Math.min(start + chunkSize, totalSize);
    const chunk = file.slice(start, end);
    const uploadUrl = partMap.get(partNumber);

    if (!uploadUrl) {
      throw new Error(`Missing presigned URL for part ${partNumber}`);
    }

    try {
      const res = await axios.put(uploadUrl, chunk, {
        headers: { "Content-Type": "application/octet-stream" },
        onUploadProgress: (e) => {
          loadedPerPart[partNumber - 1] = e.loaded;
          updateOverallProgress();
        },
      });

      const rawETag = res.headers["etag"] || res.headers.etag || "";
      const cleanETag = rawETag.replace(/^"|"$/g, "");

      if (!cleanETag) {
        throw new Error(`Server did not return ETag for part ${partNumber}`);
      }

      loadedPerPart[partNumber - 1] = chunk.size;
      updateOverallProgress();

      completedParts.push({
        PartNumber: partNumber,
        ETag: cleanETag,
      });
    } catch (err: any) {
      if (retryCount < 2) {
        console.warn(`[Multipart Upload] Retrying part ${partNumber} (attempt ${retryCount + 1})...`);
        await new Promise((resolve) => setTimeout(resolve, 1000 * (retryCount + 1)));
        return uploadChunk(partNumber, retryCount + 1);
      }
      throw err;
    }
  };

  try {
    // Run worker pool
    const workers = Array.from({ length: Math.min(concurrency, totalParts) }, async () => {
      while (partQueue.length > 0) {
        const nextPart = partQueue.shift();
        if (nextPart !== undefined) {
          await uploadChunk(nextPart);
        }
      }
    });

    await Promise.all(workers);

    // 6. Complete Multipart Upload on S3 (parts MUST be sorted in ascending order by PartNumber)
    const sortedParts = [...completedParts].sort((a, b) => a.PartNumber - b.PartNumber);
    await api.post("/uploads/multipart/complete", {
      key,
      uploadId,
      parts: sortedParts,
    });

    if (onProgress) {
      onProgress({ percent: 100, loaded: totalSize, total: totalSize });
    }

    return { key };
  } catch (error) {
    // Attempt cleanup on failure
    api.post("/uploads/multipart/abort", { key, uploadId }).catch(() => {});
    throw error;
  }
}
