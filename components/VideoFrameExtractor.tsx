import { useState } from "react";
import JSZip from "jszip";

export default function VideoFrameExtractor() {
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string>("Select Video");
  const [fps, setFps] = useState<number>(0);
  const [compression, setCompression] = useState<number>(65);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files?.[0]) {
      setVideoFile(event.target.files[0]);
      setFileName(event.target.files[0].name);
    }
  };

  const handleFpsChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(event.target.value, 10);
    if (!isNaN(value) && value >= 0) {
      setFps(value);
    }
  };

  const handleCompressionChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const value = parseInt(event.target.value, 10);
    if (!isNaN(value) && value >= 0 && value <= 100) {
      setCompression(value);
    }
  };

  const extractFrames = async () => {
    if (!videoFile) return;

    setLoading(true);
    setError(null);
    setProgress(0);

    try {
      const video = document.createElement("video");
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Failed to get canvas context");

      video.preload = "auto";
      video.src = URL.createObjectURL(videoFile);

      await new Promise<void>((resolve) => {
        video.addEventListener("loadeddata", () => resolve());
      });

      const duration = video.duration;
      const videoFps = fps || 30;
      const totalFrames = Math.ceil(duration * videoFps);
      const frameUrls: string[] = [];

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      for (let i = 0; i < totalFrames; i++) {
        const time = (i / videoFps) % duration;
        video.currentTime = time;
        await new Promise<void>((resolve) => {
          video.addEventListener(
            "seeked",
            () => {
              context.drawImage(video, 0, 0);
              const quality = (100 - compression) / 100;
              frameUrls.push(canvas.toDataURL(`image/jpeg`, quality));
              setProgress(((i + 1) / totalFrames) * 100);
              resolve();
            },
            { once: true }
          );
        });
      }

      const zip = new JSZip();
      frameUrls.forEach((url, index) => {
        const base64Data = url.split(",")[1];
        zip.file(`frame_${index + 1}.jpg`, base64Data, { base64: true });
      });

      const zipBlob = await zip.generateAsync({ type: "blob" });
      const zipUrl = URL.createObjectURL(zipBlob);

      const a = document.createElement("a");
      a.href = zipUrl;
      a.download = "frames.zip";
      a.click();
      URL.revokeObjectURL(zipUrl);
    } catch (error) {
      console.error("Error during frame extraction:", error);
      setError("An error occurred while extracting frames.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[400px] bg-gray-800 items-center p-7 rounded">
      <h1 className="text-3xl font-medium mb-8 text-center">Shery Extractor</h1>
      <div className="flex flex-col w-full">
        <label className="w-full h-10 bg-blue-500 rounded mb-4 flex items-center justify-center cursor-pointer">
          <span className="font-medium line-clamp-1 text-ellipsis px-3">
            {fileName}
          </span>
          <input
            hidden
            type="file"
            accept="video/*"
            onChange={handleFileChange}
            className="mb-4"
          />
        </label>
        <div className="flex items-center">
          <label className="text-gray-300 mb-2 w-[200px]">
            FPS (0 for Auto)
          </label>
          <input
            type="number"
            value={fps || 0}
            onChange={handleFpsChange}
            min="0"
            className="mb-4 p-2 border border-gray-300 rounded text-center text-black w-[200px]"
            placeholder="FPS"
          />
        </div>
        <div className="flex flex-col w-full mb-4">
          <label className="text-gray-300 mb-2">
            Compression Level: {compression}%
          </label>
          <input
            type="range"
            value={compression}
            onChange={handleCompressionChange}
            min="0"
            max="100"
            step="1"
            className="w-full"
          />
        </div>
        <button
          onClick={extractFrames}
          disabled={loading}
          className="bg-blue-500 hover:bg-blue-400 active:bg-blue-600 text-white rounded px-4 py-1 h-10 w-full"
        >
          {loading ? "Processing..." : "Extract Frames"}
        </button>
        {loading && (
          <div className="w-full mt-4">
            <p className="text-gray-300 mb-2">
              Progress: {Math.round(progress)}%
            </p>
            <div className="relative w-full bg-gray-700 h-2 rounded">
              <div
                className="absolute top-0 left-0 h-2 bg-blue-500 rounded"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
          </div>
        )}
        {error && <p className="text-red-500 mt-2">{error}</p>}
      </div>
    </div>
  );
}
