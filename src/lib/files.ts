export const MAX_MEDIA_BYTES = 20 * 1024 * 1024;

export const MEDIA_TYPES = {
  audio: {
    mimes: ["audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/wav", "audio/x-wav", "audio/ogg", "audio/webm", "audio/flac"],
    extensions: ["mp3", "m4a", "aac", "wav", "ogg", "oga", "opus", "webm", "flac"],
    label: "MP3, M4A, AAC, WAV, OGG or FLAC",
    accept: "audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac",
  },
  video: {
    mimes: ["video/mp4", "video/webm", "video/quicktime", "video/3gpp"],
    extensions: ["mp4", "webm", "mov", "3gp"],
    label: "MP4, WebM, MOV or 3GP",
    accept: "video/*,.mp4,.webm,.mov,.3gp",
  },
} as const;

const EXT_TO_MIME: Record<string, string> = {
  mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", ogg: "audio/ogg", oga: "audio/ogg",
  opus: "audio/ogg", flac: "audio/flac", webm: "audio/webm",
  mp4: "video/mp4", mov: "video/quicktime", "3gp": "video/3gpp",
};

export interface FileCheck {
  ok: boolean;
  mime: string;
  error?: string;
}

/** Android pickers sometimes report empty/odd mime types, so fall back to the extension. */
export function validateMediaFile(file: { name: string; size: number; type: string }, kind: "audio" | "video"): FileCheck {
  const spec = MEDIA_TYPES[kind];
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  let mime = file.type.toLowerCase();
  if (kind === "video" && ext === "webm") mime = "video/webm";
  if (!mime || !(spec.mimes as readonly string[]).includes(mime)) mime = EXT_TO_MIME[ext] ?? mime;
  if (kind === "video" && mime === "audio/webm") mime = "video/webm";

  if (!(spec.mimes as readonly string[]).includes(mime)) {
    return { ok: false, mime, error: `This file type isn't supported. Please choose ${spec.label}.` };
  }
  if (file.size === 0) return { ok: false, mime, error: "This file is empty." };
  if (file.size > MAX_MEDIA_BYTES) {
    return { ok: false, mime, error: `This file is ${(file.size / 1048576).toFixed(1)} MB. The limit is 20 MB — try a shorter clip.` };
  }
  return { ok: true, mime };
}
