import { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowUpDown,
  X,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Package,
  Plus,
  Minus,
  SlidersHorizontal,
  ChevronDown,
  Search,
  Check,
} from 'lucide-react';
import { inventarioService } from '../../../services/inventarioService';

export default function AjustarStockModal({
  isOpen,
  onClose,
  onSuccess,
  productos = [],
  productoInicialId = '',
}) {
  const [productoId, setProductoId] = useState(productoInicialId || '');
  const [tipoMovimiento, setTipoMovimiento] = useState('AJUSTE'); // 'ENTRADA', 'SALIDA', 'AJUSTE'
  const [motivo, setMotivo] = useState('CONTEO_FISICO');
  const [direccionAjuste, setDireccionAjuste] = useState('SUMAR'); // 'SUMAR', 'RESTAR'
  const [cantidad, setCantidad] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  // Dropdown de selección de producto
  const [dropdownProdAbierto, setDropdownProdAbierto] = useState(false);
  const [busquedaProd, setBusquedaProd] = useState('');
  const prodMenuRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setError('');
      setCantidad('');
      setObservaciones('');
      setDropdownProdAbierto(false);
      setBusquedaProd('');
      setTipoMovimiento('AJUSTE');
      setMotivo('CONTEO_FISICO');
      setDireccionAjuste('SUMAR');

      if (productoInicialId) {
        setProductoId(String(productoInicialId));
      } else if (productos.length > 0) {
        setProductoId(String(productos[0].id));
      }
    }
  }, [isOpen, productoInicialId, productos]);

  // Cerrar selector al hacer click fuera
  useEffect(() => {
    function clickAfuera(e) {
      if (prodMenuRef.current && !prodMenuRef.current.contains(e.target)) {
        setDropdownProdAbierto(false);
      }
    }
    document.addEventListener('pointerdown', clickAfuera);
    return () => document.removeEventListener('pointerdown', clickAfuera);
  }, []);

  const productoSeleccionado = useMemo(() => {
    return productos.find((p) => String(p.id) === String(productoId)) || productos[0] || null;
  }, [productos, productoId]);

  const productosFiltrados = useMemo(() => {
    if (!busquedaProd.trim()) return productos;
    const q = busquedaProd.toLowerCase();
    return productos.filter(
      (p) =>
        p.nombre?.toLowerCase().includes(q) ||
        p.categoria?.toLowerCase().includes(q)
    );
  }, [productos, busquedaProd]);

  // Cálculo del nuevo stock previsto
  const stockActual = Number(productoSeleccionado?.stock_actual || 0);
  const cantidadNum = Number(cantidad || 0);

  const esSuma =
    tipoMovimiento === 'ENTRADA' ||
    (tipoMovimiento === 'AJUSTE' && direccionAjuste === 'SUMAR');

  const nuevoStockCalculado = esSuma
    ? stockActual + cantidadNum
    : stockActual - cantidadNum;

  const esInvalidoPorNegativo = !esSuma && cantidadNum > stockActual;

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!productoId) {
      setError('Debes seleccionar un producto.');
      return;
    }

    if (!cantidad || cantidadNum <= 0) {
      setError('Ingresa una cantidad válida mayor a cero.');
      return;
    }

    if (esInvalidoPorNegativo) {
      setError('El stock resultante no puede ser negativo.');
      return;
    }

    setGuardando(true);
    try {
      const payload = {
        producto_id: Number(productoId),
        tipo_movimiento: tipoMovimiento,
        motivo,
        cantidad: cantidadNum,
        observaciones: observaciones.trim() || null,
      };

      if (tipoMovimiento === 'AJUSTE') {
        payload.direccion = direccionAjuste;
      }

      await inventarioService.registrarMovimiento(payload);

      if (onSuccess) {
        onSuccess(`Ajuste aplicado correctamente a "${productoSeleccionado?.nombre}".`);
      }
      onClose();
    } catch (err) {
      console.error('Error al registrar ajuste de inventario:', err);
      setError(err.message || 'Error al registrar el movimiento en el servidor.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-3xl border border-slate-200 dark:border-[#2e3158] bg-white dark:bg-[#181a33] p-4 sm:p-6 text-slate-800 dark:text-white shadow-2xl transition max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ENCABEZADO */}
        <div className="flex items-start justify-between border-b border-slate-100 dark:border-[#272948] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400">
              <SlidersHorizontal size={20} />
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-0.5">
                <span className="inline-block h-1 w-4 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                <span>OPERACIÓN DE INVENTARIO</span>
              </div>
              <h3 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Ajustar stock de producto
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#202240] dark:hover:text-white transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* FEEDBACK DE ERROR */}
        {error && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
            <span className="flex-1 font-semibold leading-relaxed">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* 1. SELECTOR BONITO DE PRODUCTO */}
          <div className="relative" ref={prodMenuRef}>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Producto a ajustar *
            </label>
            <button
              type="button"
              onClick={() => setDropdownProdAbierto((prev) => !prev)}
              className="flex w-full items-center justify-between rounded-xl border border-slate-200 dark:border-[#2e3158] bg-white dark:bg-[#141529] px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white font-medium outline-none transition shadow-2xs hover:border-indigo-400"
            >
              <span className="truncate">
                {productoSeleccionado ? productoSeleccionado.nombre : 'Seleccionar producto...'}
              </span>
              <ChevronDown size={16} className="text-slate-400 shrink-0 ml-2" />
            </button>

            {dropdownProdAbierto && (
              <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-56 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#2e3158] dark:bg-[#181a33]">
                <div className="border-b border-slate-100 p-2 dark:border-[#272948]">
                  <div className="relative flex items-center">
                    <Search size={14} className="absolute left-2.5 text-slate-400" />
                    <input
                      type="text"
                      value={busquedaProd}
                      onChange={(e) => setBusquedaProd(e.target.value)}
                      placeholder="Buscar producto por nombre..."
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs text-slate-800 outline-none focus:border-indigo-500 dark:border-[#2e3158] dark:bg-[#141529] dark:text-white"
                      autoFocus
                    />
                  </div>
                </div>

                <div className="max-h-40 overflow-y-auto p-1 space-y-0.5">
                  {productosFiltrados.map((p) => {
                    const esSel = String(p.id) === String(productoId);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setProductoId(String(p.id));
                          setDropdownProdAbierto(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                          esSel
                            ? 'bg-indigo-50 font-bold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                            : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <span className="truncate">{p.nombre}</span>
                        <span className="text-[11px] font-mono font-semibold text-slate-500 shrink-0 ml-2">
                          {Number(p.stock_actual)} {p.unidad_base}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 2. CARD CON ESTADO ACTUAL Y PROYECCIÓN */}
          {productoSeleccionado && (
            <div className="rounded-2xl border border-slate-100 dark:border-[#272948] bg-slate-50/70 dark:bg-[#141529]/60 p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Stock actual:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {stockActual} {productoSeleccionado.unidad_base || 'UND'}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs mt-1.5 pt-1.5 border-t border-slate-200/60 dark:border-[#272948]">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Stock resultante:</span>
                <span
                  className={`font-mono font-bold ${
                    esInvalidoPorNegativo
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-indigo-600 dark:text-indigo-400'
                  }`}
                >
                  {nuevoStockCalculado} {productoSeleccionado.unidad_base || 'UND'}
                </span>
              </div>
            </div>
          )}

          {/* 3. TIPO DE MOVIMIENTO (TOGGLE BUTTONS) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Tipo de movimiento *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'ENTRADA', label: 'Entrada (+)', motivoDef: 'CORRECCION' },
                { id: 'SALIDA', label: 'Salida (-)', motivoDef: 'MERMA' },
                { id: 'AJUSTE', label: 'Ajuste (±)', motivoDef: 'CONTEO_FISICO' },
              ].map((t) => {
                const activo = tipoMovimiento === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTipoMovimiento(t.id);
                      setMotivo(t.motivoDef);
                    }}
                    className={`rounded-xl py-2 px-3 text-xs font-bold transition shadow-2xs border ${
                      activo
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-white dark:bg-[#141529] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[#2e3158] hover:bg-slate-50'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. DIRECCIÓN (SOLO SI ES AJUSTE) & MOTIVO */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {tipoMovimiento === 'AJUSTE' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Dirección del ajuste *
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDireccionAjuste('SUMAR')}
                    className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold border transition ${
                      direccionAjuste === 'SUMAR'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                        : 'bg-white dark:bg-[#141529] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-[#2e3158]'
                    }`}
                  >
                    <Plus size={13} strokeWidth={2.5} />
                    <span>Sumar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDireccionAjuste('RESTAR')}
                    className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold border transition ${
                      direccionAjuste === 'RESTAR'
                        ? 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                        : 'bg-white dark:bg-[#141529] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-[#2e3158]'
                    }`}
                  >
                    <Minus size={13} strokeWidth={2.5} />
                    <span>Restar</span>
                  </button>
                </div>
              </div>
            )}

            <div className={tipoMovimiento !== 'AJUSTE' ? 'sm:col-span-2' : ''}>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Motivo justificado *
              </label>
              <select
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-[#2e3158] bg-white dark:bg-[#141529] px-3.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500 shadow-2xs font-medium"
              >
                {tipoMovimiento === 'ENTRADA' && (
                  <>
                    <option value="CORRECCION">Corrección de stock</option>
                    <option value="DEVOLUCION">Devolución de cliente</option>
                  </>
                )}
                {tipoMovimiento === 'SALIDA' && (
                  <>
                    <option value="MERMA">Merma / Vencimiento</option>
                    <option value="CORRECCION">Corrección de stock</option>
                  </>
                )}
                {tipoMovimiento === 'AJUSTE' && (
                  <>
                    <option value="CONTEO_FISICO">Conteo físico periódico</option>
                    <option value="CORRECCION">Corrección de discrepancia</option>
                  </>
                )}
              </select>
            </div>
          </div>

          {/* 5. CANTIDAD A REGISTRAR */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Cantidad a registrar *
            </label>
            <div className="relative flex items-center">
              <input
                type="number"
                step="0.001"
                min="0.001"
                required
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
                placeholder="Ej. 5 ó 0.500"
                className="w-full rounded-xl border border-slate-200 dark:border-[#2e3158] bg-white dark:bg-[#141529] px-3.5 py-2.5 text-xs sm:text-sm font-mono font-bold text-slate-900 dark:text-white outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:focus:ring-indigo-950/50 shadow-2xs"
              />
              <span className="absolute right-3 text-xs font-semibold text-slate-400">
                {productoSeleccionado?.unidad_base || 'UND'}
              </span>
            </div>
          </div>

          {/* 6. OBSERVACIONES */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Observaciones o justificación (opcional)
            </label>
            <textarea
              rows={2}
              maxLength={250}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Detalle de conteo, estado físico o motivo del ajuste..."
              className="w-full rounded-xl border border-slate-200 dark:border-[#2e3158] bg-white dark:bg-[#141529] px-3.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500 shadow-2xs resize-none"
            />
          </div>

          {/* BOTONES */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-[#272948]">
            <button
              type="button"
              disabled={guardando}
              onClick={onClose}
              className="rounded-xl border border-slate-200 dark:border-[#2e3158] bg-white dark:bg-[#141529] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#202240] transition disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando || esInvalidoPorNegativo}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white shadow-md hover:bg-indigo-700 disabled:opacity-50 transition active:scale-95"
            >
              {guardando ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={14} />
                  <span>Aplicar movimiento</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
