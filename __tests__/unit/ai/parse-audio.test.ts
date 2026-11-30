import { normalizeAudioMimeType, parseAudioBase64 } from "@/lib/ai/parse-audio";

describe("parseAudioBase64", () => {
  it("parses audio data URLs and strips codec parameters", () => {
    const result = parseAudioBase64("data:audio/webm;codecs=opus;base64,abc123==");

    expect(result).toEqual({
      mimeType: "audio/webm",
      data: "abc123==",
    });
  });

  it("normalizes m4a and mp3 aliases to Gemini-compatible mime types", () => {
    expect(normalizeAudioMimeType("audio/x-m4a")).toBe("audio/mp4");
    expect(normalizeAudioMimeType("audio/mp3;codecs=mp3")).toBe("audio/mpeg");

    expect(parseAudioBase64("data:audio/x-m4a;base64,m4adata")).toEqual({
      mimeType: "audio/mp4",
      data: "m4adata",
    });
  });

  it("throws on unsupported audio formats", () => {
    expect(() => parseAudioBase64("data:audio/midi;base64,mididata")).toThrow(
      "Unsupported audio format: audio/midi"
    );
  });

  it("defaults to audio/webm for raw base64", () => {
    const result = parseAudioBase64("rawaudiodata");

    expect(result).toEqual({
      mimeType: "audio/webm",
      data: "rawaudiodata",
    });
  });
});
