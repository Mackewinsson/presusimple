"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceRecorderErrorCode =
  | "unsupported"
  | "permission_denied"
  | "not_found"
  | "recording_failed";

export interface RecordedAudioResult {
  base64: string;
  duration: number;
  url: string;
}

const PREFERRED_AUDIO_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
  "audio/ogg",
];

export const MAX_VOICE_RECORDING_SECONDS = 90;
export const SPEECH_AUDIO_BITRATE_BPS = 24000;

export function getPreferredAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return undefined;
  }
  return PREFERRED_AUDIO_MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
}

export function formatRecordingDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function mapMediaError(error: unknown): VoiceRecorderErrorCode {
  const name =
    error && typeof error === "object" && "name" in error
      ? String((error as { name?: unknown }).name)
      : "";

  if (
    name === "NotAllowedError" ||
    name === "PermissionDeniedError" ||
    name === "SecurityError"
  ) {
    return "permission_denied";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "not_found";
  }
  return "recording_failed";
}

async function requestAudioStream(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (error) {
    const name =
      error && typeof error === "object" && "name" in error
        ? String((error as { name?: unknown }).name)
        : "";
    if (name === "OverconstrainedError" || name === "TypeError") {
      return navigator.mediaDevices.getUserMedia({ audio: true });
    }
    throw error;
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to read recorded audio"));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read recorded audio"));
    reader.readAsDataURL(blob);
  });
}

export function useVoiceRecorder(maxDurationSeconds = MAX_VOICE_RECORDING_SECONDS) {
  const [isSupported, setIsSupported] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioDuration, setAudioDuration] = useState(0);
  const [errorCode, setErrorCode] = useState<VoiceRecorderErrorCode | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const cancelledRef = useRef<boolean>(false);
  const stopResolverRef = useRef<((result: RecordedAudioResult | null) => void) | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const supported =
      typeof window !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== "undefined";
    setIsSupported(supported);
  }, []);

  const cleanupRecordingResources = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  const revokeCurrentAudioUrl = useCallback(() => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  }, []);

  const clearAudio = useCallback(() => {
    revokeCurrentAudioUrl();
    setAudioBase64(null);
    setAudioUrl(null);
    setAudioDuration(0);
    setErrorCode(null);
  }, [revokeCurrentAudioUrl]);

  const stopRecording = useCallback((): Promise<RecordedAudioResult | null> => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      stopResolverRef.current = resolve;
      try {
        recorder.stop();
      } catch {
        cleanupRecordingResources();
        setIsRecording(false);
        stopResolverRef.current = null;
        resolve(null);
      }
    });
  }, [cleanupRecordingResources]);

  const cancelRecording = useCallback(() => {
    cancelledRef.current = true;
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        // Ignore stop errors during cancel
      }
    }
    cleanupRecordingResources();
    chunksRef.current = [];
    setIsRecording(false);
    setRecordingDuration(0);
    if (stopResolverRef.current) {
      stopResolverRef.current(null);
      stopResolverRef.current = null;
    }
  }, [cleanupRecordingResources]);

  const startRecording = useCallback(async (): Promise<boolean> => {
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setErrorCode("unsupported");
      return false;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      return false;
    }

    clearAudio();
    setErrorCode(null);
    cancelledRef.current = false;
    chunksRef.current = [];

    try {
      const stream = await requestAudioStream();
      streamRef.current = stream;

      const mimeType = getPreferredAudioMimeType();
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, {
          ...(mimeType ? { mimeType } : {}),
          audioBitsPerSecond: SPEECH_AUDIO_BITRATE_BPS,
        });
      } catch {
        recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
      }

      mediaRecorderRef.current = recorder;
      startTimeRef.current = Date.now();
      setRecordingDuration(0);
      setIsRecording(true);

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        cleanupRecordingResources();
        setIsRecording(false);
        setErrorCode("recording_failed");
        if (stopResolverRef.current) {
          stopResolverRef.current(null);
          stopResolverRef.current = null;
        }
      };

      recorder.onstop = async () => {
        const elapsedSeconds = Math.max(
          1,
          Math.round((Date.now() - startTimeRef.current) / 1000)
        );
        const recordedMimeType = recorder.mimeType || mimeType || "audio/webm";
        const chunks = [...chunksRef.current];
        chunksRef.current = [];

        cleanupRecordingResources();
        setIsRecording(false);

        if (cancelledRef.current || chunks.length === 0) {
          if (stopResolverRef.current) {
            stopResolverRef.current(null);
            stopResolverRef.current = null;
          }
          return;
        }

        try {
          const blob = new Blob(chunks, { type: recordedMimeType });
          if (blob.size === 0) {
            setErrorCode("recording_failed");
            if (stopResolverRef.current) {
              stopResolverRef.current(null);
              stopResolverRef.current = null;
            }
            return;
          }
          const base64 = await blobToDataUrl(blob);
          const url = URL.createObjectURL(blob);
          revokeCurrentAudioUrl();
          audioUrlRef.current = url;

          setAudioBase64(base64);
          setAudioUrl(url);
          setAudioDuration(elapsedSeconds);
          setRecordingDuration(elapsedSeconds);

          if (stopResolverRef.current) {
            stopResolverRef.current({ base64, duration: elapsedSeconds, url });
            stopResolverRef.current = null;
          }
        } catch {
          setErrorCode("recording_failed");
          if (stopResolverRef.current) {
            stopResolverRef.current(null);
            stopResolverRef.current = null;
          }
        }
      };

      recorder.start();

      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setRecordingDuration(elapsed);
        if (elapsed >= maxDurationSeconds && mediaRecorderRef.current?.state === "recording") {
          void stopRecording();
        }
      }, 500);

      return true;
    } catch (error) {
      cleanupRecordingResources();
      setIsRecording(false);
      setErrorCode(mapMediaError(error));
      return false;
    }
  }, [
    clearAudio,
    cleanupRecordingResources,
    maxDurationSeconds,
    revokeCurrentAudioUrl,
    stopRecording,
  ]);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore stop errors on unmount
        }
      }
      cleanupRecordingResources();
      revokeCurrentAudioUrl();
    };
  }, [cleanupRecordingResources, revokeCurrentAudioUrl]);

  return {
    isSupported,
    isRecording,
    recordingDuration,
    audioBase64,
    audioUrl,
    audioDuration,
    errorCode,
    startRecording,
    stopRecording,
    cancelRecording,
    clearAudio,
  };
}
