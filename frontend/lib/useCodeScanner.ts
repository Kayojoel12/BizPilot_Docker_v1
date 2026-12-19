"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/**
 * Lecture de QR codes / codes-barres avec la caméra (BarcodeDetector si le navigateur l'a,
 * sinon jsQR). `onCode` reçoit chaque code lu ; le même code n'est rendu qu'une fois
 * toutes les `repeatMs` millisecondes pour éviter les doubles lectures.
 */
export function useCodeScanner(onCode: (code: string) => void | Promise<void>, onError: (m: string) => void, repeatMs = 2000) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastCode = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const handler = useRef(onCode);
  handler.current = onCode;
  const [camera, setCamera] = useState(false);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamera(false);
  }, []);

  useEffect(() => () => stop(), [stop]);

  const emit = useCallback(async (raw: string) => {
    const c = raw.trim();
    if (!c) return;
    if (lastCode.current.code === c && Date.now() - lastCode.current.at < repeatMs) return;
    lastCode.current = { code: c, at: Date.now() };
    await handler.current(c);
  }, [repeatMs]);

  // Le flux est branché dès que la balise <video> est affichée (et pas avant : sinon écran noir, aucun scan)
  useEffect(() => {
    const v = videoRef.current;
    if (!camera || !v || !streamRef.current) return;
    if (v.srcObject !== streamRef.current) v.srcObject = streamRef.current;
    v.setAttribute("playsinline", "true");
    void v.play().catch(() => undefined);
  }, [camera]);

  useEffect(() => {
    if (!camera) return;
    let timer = 0;
    let cancelled = false;
    let detector: Detector | null = null;
    let jsQR: ((d: Uint8ClampedArray, w: number, h: number, o?: { inversionAttempts: string }) => { data: string } | null) | null = null;
    // jsQR est toujours chargé : il prend le relais si le détecteur du navigateur manque ou échoue
    void import("jsqr").then((m) => { jsQR = m.default as unknown as typeof jsQR; });
    const BD = (window as unknown as { BarcodeDetector?: (new (o: { formats: string[] }) => Detector) & { getSupportedFormats?: () => Promise<string[]> } }).BarcodeDetector;
    if (BD) {
      void (BD.getSupportedFormats?.() ?? Promise.resolve(["qr_code"])).then((formats) => {
        if (cancelled || !formats.includes("qr_code")) return;
        try { detector = new BD({ formats: ["qr_code", "ean_13", "ean_8", "code_128"].filter((f) => formats.includes(f)) }); } catch { detector = null; }
      }).catch(() => undefined);
    }

    const lireAvecJsQR = (v: HTMLVideoElement): string | null => {
      const cv = canvasRef.current;
      if (!jsQR || !cv || !v.videoWidth) return null;
      // Image réduite (640 px max) : beaucoup plus rapide sur téléphone, QR toujours lisible
      const scale = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
      cv.width = Math.round(v.videoWidth * scale);
      cv.height = Math.round(v.videoHeight * scale);
      const ctx = cv.getContext("2d", { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(v, 0, 0, cv.width, cv.height);
      const img = ctx.getImageData(0, 0, cv.width, cv.height);
      return jsQR(img.data, img.width, img.height, { inversionAttempts: "attemptBoth" })?.data ?? null;
    };

    const tick = async () => {
      if (cancelled) return;
      const v = videoRef.current;
      if (v && v.readyState >= 2 && v.videoWidth > 0) {
        let code: string | null = null;
        if (detector) {
          try {
            const codes = await detector.detect(v);
            code = codes[0]?.rawValue ?? null;
          } catch { detector = null; /* détecteur en panne : jsQR prend le relais */ }
        }
        if (!code) {
          try { code = lireAvecJsQR(v); } catch { code = null; }
        }
        if (code) await emit(code);
      }
      timer = window.setTimeout(tick, 200);
    };
    void tick();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [camera, emit]);

  const start = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("no-media");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      // Mise au point continue quand l'appareil le permet (QR proche de l'objectif)
      const track = stream.getVideoTracks()[0];
      const caps = (track?.getCapabilities?.() ?? {}) as { focusMode?: string[] };
      if (caps.focusMode?.includes("continuous")) {
        void track.applyConstraints({ advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] }).catch(() => undefined);
      }
      streamRef.current = stream;
      setCamera(true);
    } catch {
      onError("Caméra indisponible : autorisez-la dans le navigateur (le site doit être en https), ou utilisez une douchette / la saisie du code.");
    }
  }, [onError]);

  return { videoRef, canvasRef, camera, start, stop };
}

/** Retrouve le produit d'un code scanné : QR BizPilot « BIZPILOT|<sku> », SKU, code-barres ou identifiant. */
export function findProductByCode<T extends { id: string; sku: string; barcode?: string; archived?: boolean }>(products: T[], raw: string): T | undefined {
  let c = raw.trim();
  if (c.toUpperCase().startsWith("BIZPILOT|")) c = c.slice(9);
  const live = products.filter((p) => !p.archived);
  return (
    live.find((p) => p.sku.toUpperCase() === c.toUpperCase()) ??
    live.find((p) => p.barcode && p.barcode === c) ??
    live.find((p) => p.id === c)
  );
}
