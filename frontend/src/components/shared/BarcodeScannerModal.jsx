import { useState, useEffect, useRef, useCallback } from "react";
import {
  X,
  Camera,
  RotateCcw,
  Flashlight,
  FlashlightOff,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  Keyboard,
  ScanBarcode,
  HelpCircle,
} from "lucide-react";
import { BrowserMultiFormatReader, BarcodeFormat } from "@zxing/browser";

/**
 * Emite un pitido agradable y breve mediante Web Audio API como confirmación sonora.
 */
function reproducirBeepExito() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime); // A5
    osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.1); // A6

    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.12);
    setTimeout(() => ctx.close().catch(() => {}), 200);
  } catch {
    // Si el navegador bloquea el audio no interrumpir el flujo
  }
}

/**
 * Componente modal para escaneo de códigos de barras con cámara móvil o webcam.
 *
 * @param {boolean} isOpen - Estado de visibilidad del modal
 * @param {function} onClose - Función para cerrar el modal
 * @param {function} onScan - Callback invocado con el código de barras detectado: onScan(codigo)
 * @param {string} [titulo="Escanear código de barras"] - Título del encabezado
 */
export default function BarcodeScannerModal({
  isOpen,
  onClose,
  onScan,
  titulo = "Escanear código de barras",
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const controlsRef = useRef(null);
  const zxingReaderRef = useRef(null);
  const lockedRef = useRef(false);

  const [iniciando, setIniciando] = useState(true);
  const [errorCamara, setErrorCamara] = useState(null);
  const [dispositivos, setDispositivos] = useState([]);
  const [dispositivoActualId, setDispositivoActualId] = useState(null);
  const [tieneLinterna, setTieneLinterna] = useState(false);
  const [linternaEncendida, setLinternaEncendida] = useState(false);
  const [codigoDetectado, setCodigoDetectado] = useState(null);
  const [modoManual, setModoManual] = useState(false);
  const [codigoManual, setCodigoManual] = useState("");

  // Detener la cámara y liberar recursos de hardware
  const detenerCamara = useCallback(() => {
    if (controlsRef.current) {
      try {
        controlsRef.current.stop();
      } catch {
        // Ignorar errores al detener lector
      }
      controlsRef.current = null;
    }

    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((track) => track.stop());
      } catch {
        // Ignorar errores al detener tracks
      }
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setTieneLinterna(false);
    setLinternaEncendida(false);
  }, []);

  // Manejar detección exitosa (con protección estricta contra lecturas duplicadas)
  const manejarDeteccion = useCallback(
    (codigoCrudo) => {
      if (lockedRef.current) return;
      if (!codigoCrudo || typeof codigoCrudo !== "string") return;

      const codigoLimpio = codigoCrudo.trim();
      if (!codigoLimpio) return;

      // Bloquear lecturas adicionales de inmediato
      lockedRef.current = true;
      setCodigoDetectado(codigoLimpio);

      // Feedback háptico y sonoro
      reproducirBeepExito();
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        try {
          navigator.vibrate([80]);
        } catch {
          // Ignorar si vibrate no está disponible
        }
      }

      // Detener cámara de inmediato tras lectura válida
      detenerCamara();

      // Notificar al componente padre con breve retardo visual para feedback
      setTimeout(() => {
        onScan(codigoLimpio);
        onClose();
      }, 550);
    },
    [detenerCamara, onScan, onClose]
  );

  // Inicializar flujo de la cámara
  const iniciarCamara = useCallback(
    async (deviceId = null) => {
      setIniciando(true);
      setErrorCamara(null);
      lockedRef.current = false;
      setCodigoDetectado(null);

      detenerCamara();

      // Validar soporte de getUserMedia
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setErrorCamara({
          tipo: "NO_SOPORTADO",
          mensaje:
            "Tu navegador no soporta el acceso a la cámara. En celulares, asegúrate de acceder mediante conexión segura HTTPS.",
        });
        setIniciando(false);
        return;
      }

      try {
        // Restricciones de video: preferir cámara trasera (environment) para enfocar productos
        const videoConstraints = deviceId
          ? { deviceId: { exact: deviceId } }
          : {
              facingMode: { ideal: "environment" },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            };

        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });

        streamRef.current = stream;

        // Comprobar soporte de linterna (torch)
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          const capabilities = videoTrack.getCapabilities ? videoTrack.getCapabilities() : {};
          setTieneLinterna(Boolean(capabilities.torch));
        }

        // Listar cámaras disponibles para permitir alternar
        try {
          const allDevices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = allDevices.filter((d) => d.kind === "videoinput");
          setDispositivos(videoInputs);
          if (videoTrack) {
            const currentSettings = videoTrack.getSettings ? videoTrack.getSettings() : {};
            setDispositivoActualId(currentSettings.deviceId || videoInputs[0]?.deviceId || null);
          }
        } catch {
          // Ignorar error al enumerar dispositivos
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        // Iniciar motor de lectura ZXing con formatos comerciales estándar
        const hints = new Map();
        const formatosPermitidos = [
          BarcodeFormat.EAN_13,
          BarcodeFormat.EAN_8,
          BarcodeFormat.UPC_A,
          BarcodeFormat.UPC_E,
          BarcodeFormat.CODE_128,
          BarcodeFormat.QR_CODE,
        ];
        hints.set(2, formatosPermitidos); // DecodeHintType.POSSIBLE_FORMATS = 2

        const reader = new BrowserMultiFormatReader(hints, {
          delayBetweenScanAttempts: 80,
          delayBetweenScanSuccess: 1000,
        });
        zxingReaderRef.current = reader;

        if (videoRef.current) {
          const controls = await reader.decodeFromVideoElement(
            videoRef.current,
            (result) => {
              if (result && !lockedRef.current) {
                const text = result.getText ? result.getText() : String(result);
                manejarDeteccion(text);
              }
            }
          );
          controlsRef.current = controls;
        }

        setIniciando(false);
      } catch (err) {
        console.error("Error al acceder a la cámara:", err);
        let mensaje = "No se pudo iniciar la cámara.";
        let tipo = "ERROR_GENERAL";

        if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
          tipo = "PERMISO_DENEGADO";
          mensaje =
            "Permiso de cámara denegado. Permite el acceso a la cámara en los ajustes de tu navegador para escanear productos.";
        } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
          tipo = "NO_ENCONTRADA";
          mensaje = "No se detectó ninguna cámara disponible en tu dispositivo.";
        } else if (err.name === "NotReadableError" || err.name === "TrackStartError") {
          tipo = "OCUPADA";
          mensaje = "La cámara está en uso por otra aplicación o pestaña del navegador.";
        } else if (typeof window !== "undefined" && !window.isSecureContext) {
          tipo = "CONTEXTO_INSEGURO";
          mensaje =
            "Los navegadores móviles requieren conexión segura HTTPS para acceder a la cámara. En red local utiliza localhost o un certificado SSL.";
        }

        setErrorCamara({ tipo, mensaje });
        setIniciando(false);
      }
    },
    [detenerCamara, manejarDeteccion]
  );

  // Alternar linterna / flash
  const alternarLinterna = async () => {
    if (!streamRef.current || !tieneLinterna) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track) return;

    try {
      const nuevoEstado = !linternaEncendida;
      await track.applyConstraints({
        advanced: [{ torch: nuevoEstado }],
      });
      setLinternaEncendida(nuevoEstado);
    } catch (e) {
      console.warn("No se pudo alternar la linterna:", e);
    }
  };

  // Alternar entre cámaras disponibles (frontal / trasera)
  const alternarCamara = () => {
    if (dispositivos.length <= 1) return;
    const currentIndex = dispositivos.findIndex((d) => d.deviceId === dispositivoActualId);
    const nextIndex = (currentIndex + 1) % dispositivos.length;
    const nextDevice = dispositivos[nextIndex];
    if (nextDevice) {
      setDispositivoActualId(nextDevice.deviceId);
      iniciarCamara(nextDevice.deviceId);
    }
  };

  // Enviar código ingresado manualmente
  const handleEnviarManual = (e) => {
    e.preventDefault();
    const codigo = codigoManual.trim();
    if (!codigo) return;
    manejarDeteccion(codigo);
  };

  // Ciclo de vida: Iniciar al abrir, limpiar al cerrar o desmontar
  useEffect(() => {
    if (isOpen) {
      iniciarCamara();
    } else {
      detenerCamara();
    }

    return () => {
      detenerCamara();
    };
  }, [isOpen, iniciarCamara, detenerCamara]);

  // Cerrar con tecla Escape
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-4 backdrop-blur-md transition-opacity"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-escaner"
    >
      <div
        className="relative flex w-full max-w-md flex-col overflow-hidden rounded-3xl border border-slate-700/80 bg-slate-900 text-white shadow-2xl transition"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ENCABEZADO DEL MODAL */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5 bg-slate-900/90">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600/30 text-indigo-400 border border-indigo-500/40">
              <ScanBarcode size={17} />
            </div>
            <div>
              <h2 id="titulo-escaner" className="text-sm font-bold text-white tracking-tight">
                {titulo}
              </h2>
              <p className="text-[11px] text-slate-400">
                Apunta la cámara al código de barras
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Cerrar escáner"
          >
            <X size={18} />
          </button>
        </div>

        {/* CONTENEDOR DEL VISOR DE CÁMARA */}
        <div className="relative aspect-4/3 w-full overflow-hidden bg-black flex items-center justify-center">
          {/* Elemento de video principal */}
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`h-full w-full object-cover transition-opacity duration-300 ${
              iniciando || errorCamara ? "opacity-20" : "opacity-100"
            }`}
          />

          {/* ESTADO: CARGANDO CÁMARA */}
          {iniciando && !errorCamara && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/70 p-4 text-center">
              <Loader2 size={32} className="animate-spin text-indigo-400" />
              <p className="text-xs font-medium text-slate-300">
                Iniciando cámara trasera...
              </p>
              <p className="text-[11px] text-slate-400 max-w-xs">
                Acepta el permiso del navegador si te lo solicita
              </p>
            </div>
          )}

          {/* ESTADO: ERROR O PERMISO DENEGADO */}
          {errorCamara && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/90 p-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30">
                <AlertTriangle size={24} />
              </div>
              <p className="text-xs font-semibold text-rose-300 max-w-xs">
                {errorCamara.mensaje}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => iniciarCamara(dispositivoActualId)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-500 transition active:scale-95"
                >
                  <RotateCcw size={13} />
                  Reintentar
                </button>
                <button
                  type="button"
                  onClick={() => setModoManual(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-700 transition"
                >
                  <Keyboard size={13} />
                  Ingreso manual
                </button>
              </div>
            </div>
          )}

          {/* OVERLAY DEL ÁREA DE ESCANEO (VIEWFINDER) */}
          {!iniciando && !errorCamara && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              {/* Marco de enfoque centrado */}
              <div
                className={`relative h-44 w-64 sm:h-48 sm:w-72 rounded-2xl border-2 transition-all duration-300 ${
                  codigoDetectado
                    ? "border-emerald-400 bg-emerald-500/15 shadow-[0_0_25px_rgba(16,185,129,0.5)]"
                    : "border-indigo-400/90 shadow-[0_0_20px_rgba(99,102,241,0.25)]"
                }`}
              >
                {/* Esquinas destacadas */}
                <span className="absolute -top-1 -left-1 h-5 w-5 border-t-4 border-l-4 border-indigo-400 rounded-tl-lg" />
                <span className="absolute -top-1 -right-1 h-5 w-5 border-t-4 border-r-4 border-indigo-400 rounded-tr-lg" />
                <span className="absolute -bottom-1 -left-1 h-5 w-5 border-b-4 border-l-4 border-indigo-400 rounded-bl-lg" />
                <span className="absolute -bottom-1 -right-1 h-5 w-5 border-b-4 border-r-4 border-indigo-400 rounded-br-lg" />

                {/* Línea láser de escaneo animada */}
                {!codigoDetectado ? (
                  <div className="absolute inset-x-2 top-0 h-0.5 bg-gradient-to-r from-transparent via-rose-500 to-transparent shadow-[0_0_8px_#f43f5e] animate-[scan_2s_ease-in-out_infinite]" />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center gap-2 bg-emerald-950/80 rounded-2xl text-emerald-300 text-xs font-bold">
                    <CheckCircle2 size={20} className="text-emerald-400 animate-bounce" />
                    <span>¡Código: {codigoDetectado}!</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* BOTONES FLOTANTES SUPERPUESTOS EN LA CÁMARA */}
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            {tieneLinterna && !errorCamara && !iniciando && (
              <button
                type="button"
                onClick={alternarLinterna}
                className={`flex h-9 w-9 items-center justify-center rounded-xl border backdrop-blur-md transition ${
                  linternaEncendida
                    ? "border-amber-400 bg-amber-400/30 text-amber-300"
                    : "border-white/20 bg-black/40 text-white/90 hover:bg-black/60"
                }`}
                title={linternaEncendida ? "Apagar linterna" : "Encender linterna"}
                aria-label="Alternar linterna"
              >
                {linternaEncendida ? <FlashlightOff size={16} /> : <Flashlight size={16} />}
              </button>
            )}

            {dispositivos.length > 1 && !errorCamara && !iniciando && (
              <button
                type="button"
                onClick={alternarCamara}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-black/40 text-white/90 backdrop-blur-md hover:bg-black/60 transition"
                title="Cambiar de cámara"
                aria-label="Cambiar cámara"
              >
                <RotateCcw size={15} />
              </button>
            )}
          </div>

          {/* ETIQUETA INFORMATIVA INFERIOR */}
          <div className="absolute bottom-2 inset-x-2 text-center pointer-events-none">
            <span className="inline-block rounded-full bg-slate-950/80 px-3 py-1 text-[10px] text-slate-300 backdrop-blur-xs border border-white/10">
              EAN-13 · EAN-8 · UPC-A · UPC-E · Code 128
            </span>
          </div>
        </div>

        {/* PIE DEL MODAL: INGRESO MANUAL O CONTROLES */}
        <div className="border-t border-slate-800 bg-slate-900 p-4 space-y-3">
          {modoManual ? (
            <form onSubmit={handleEnviarManual} className="space-y-2.5">
              <label className="block text-xs font-semibold text-slate-300">
                Ingresa el código numérico manualmente:
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  autoFocus
                  value={codigoManual}
                  onChange={(e) => setCodigoManual(e.target.value)}
                  placeholder="Ej. 7751234567890"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-mono text-white placeholder:text-slate-500 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  disabled={!codigoManual.trim()}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-500 transition disabled:opacity-40"
                >
                  Confirmar
                </button>
              </div>
              <button
                type="button"
                onClick={() => setModoManual(false)}
                className="text-[11px] text-indigo-400 hover:underline"
              >
                ← Volver a la cámara
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-between gap-3 text-xs">
              <button
                type="button"
                onClick={() => setModoManual(true)}
                className="flex items-center gap-1.5 text-slate-400 hover:text-indigo-400 transition text-[11.5px]"
              >
                <Keyboard size={14} />
                <span>¿Problemas para enfocar? Ingresar manual</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2 font-medium text-slate-300 hover:bg-slate-700 hover:text-white transition"
              >
                Cerrar
              </button>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes scan {
          0% { top: 0%; opacity: 0.3; }
          50% { top: 96%; opacity: 1; }
          100% { top: 0%; opacity: 0.3; }
        }
      `}</style>
    </div>
  );
}
