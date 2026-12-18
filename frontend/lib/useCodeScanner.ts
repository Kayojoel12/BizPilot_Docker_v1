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

  useEffect(() => {
    if (!camera) return;
    let timer = 0;
    let cancelled = false;
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    const detector = BD ? new BD({ formats: ["qr_code", "ean_13", "code_128"] }) : null;
    let jsQR: ((d: Uint8ClampedArray, w: number, h: number) => { data: string } | null) | null = null;
    if (!detector) void import("jsqr").then((m) => { jsQR = m.default as unknown as typeof jsQR; });

    const tick = async () => {
      if (cancelled) return;
      const v = videoRef.current;
      if (v && v.readyState >= 2) {
        try {
          if (detector) {
            const codes = await detector.detect(v);
            if (codes[0]) await emit(codes[0].rawValue);
          } else if (jsQR && canvasRef.current) {
            const cv = canvasRef.current;
            cv.width = v.videoWidth; cv.height = v.videoHeight;
            const ctx = cv.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0);
              const img = ctx.getImageData(0, 0, cv.width, cv.height);
              const res = jsQR(img.data, img.width, img.height);
              if (res?.data) await emit(res.data);
            }
          }
        } catch { /* image illisible : on continue */ }
      }
      timer = window.setTimeout(tick, 250);
    };
    void tick();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [camera, emit]);

  const start = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      setCamera(true);
      setTimeout(() => {
        if (videoRef.current) { videoRef.current.srcObject = stream; void videoRef.current.play(); }
      }, 0);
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
