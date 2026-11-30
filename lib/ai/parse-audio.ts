const AUDIO_DATA_URL_PATTERN =
  /^data:((?:audio|video)\/[a-zA-Z0-9.+-]+)(?:\s*;\s*[^;,=]+=[^;,]+)*\s*;base64,(.+)$/;

const MIME_ALIASES: Record<string, string> = {
  "audio/x-m4a": "audio/mp4",
  "audio/m4a": "audio/mp4",
  "video/mp4": "audio/mp4",
  "video/webm": "audio/webm",
  "audio/mp3": "audio/mpeg",
  "audio/x-wav": "audio/wav",
  "audio/wave": "audio/wav",
  "audio/x-aac": "audio/aac",
};

export const SUPPORTED_AUDIO_MIME_TYPES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
  "audio/aac",
  "audio/flac",
]);

export function normalizeAudioMimeType(mimeType: string): string {
  const base = mimeType.split(";")[0].trim().toLowerCase();
  return MIME_ALIASES[base] ?? base;
}

export function parseAudioBase64(audioBase64: string): {
  mimeType: string;
  data: string;
} {
  const match = audioBase64.match(AUDIO_DATA_URL_PATTERN);
  if (match) {
    const mimeType = normalizeAudioMimeType(match[1]);
    if (!SUPPORTED_AUDIO_MIME_TYPES.has(mimeType)) {
      throw new Error(`Unsupported audio format: ${mimeType}`);
    }
    return { mimeType, data: match[2] };
  }

  return {
    mimeType: "audio/webm",
    data: audioBase64.replace(/^data:[^;]+(?:;[^;,=]+=[^;,]+)*;base64,/, ""),
  };
}
