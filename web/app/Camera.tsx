import { useEffect, useRef, useState } from "react";
import { Camera as Lens } from "lucide-react";
export default function Camera({
  submit,
  practice,
}: {
  submit: (file: Blob) => Promise<void>;
  practice: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [warning, warn] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (photo) {
      const src = URL.createObjectURL(photo);
      setUrl(src);
      return () => URL.revokeObjectURL(src);
    }
    let stream: MediaStream | undefined,
      dead = false;
    setReady(false);
    async function open() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (dead) stream.getTracks().forEach((t) => t.stop());
        else if (ref.current) ref.current.srcObject = stream;
      } catch {
        warn(
          "Allow camera access in Chrome. Use localhost or HTTPS, then reopen this panel.",
        );
      }
    }
    open();
    return () => {
      dead = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [photo]);
  function capture() {
    const v = ref.current!;
    if (!v.videoWidth) return;
    const scale = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement("canvas");
    c.width = v.videoWidth * scale;
    c.height = v.videoHeight * scale;
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    c.toBlob(setPhoto, "image/jpeg", 0.82);
  }
  return (
    <>
      <p>
        Park first. Photograph the checkpoint without people or number plates.{" "}
        {practice
          ? "This practice photo stays on this device."
          : "The server reads the image and discards it after checking the file."}
      </p>
      {photo ? (
        <img className="preview" src={url} alt="Review your capture" />
      ) : (
        <video
          className="preview"
          autoPlay
          playsInline
          muted
          ref={ref}
          onPlaying={() => setReady(true)}
        />
      )}
      {warning && <p role="alert">{warning}</p>}
      {photo ? (
        <div className="flex">
          <button
            disabled={busy}
            onClick={() => {
              warn("");
              setPhoto(null);
            }}
          >
            Retake
          </button>
          <button
            className="primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await submit(photo);
              } catch (e) {
                warn((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {practice ? "Finish practice" : "Submit check-in"}
          </button>
        </div>
      ) : (
        <button className="primary wide" disabled={!ready} onClick={capture}>
          <Lens /> Take photo
        </button>
      )}
    </>
  );
}
