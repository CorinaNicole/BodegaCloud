import { useState, useEffect, useMemo } from 'react';
import {
  ShoppingBag,
  Plus,
  Search,
  CalendarDays,
  FileText,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  X,
  Eye,
  Trash2,
  Building2,
  DollarSign,
  Download,
  Loader2,
  Ban,
} from 'lucide-react';
import { comprasService } from '../../../services/comprasService';
import { proveedoresService } from '../../../services/proveedoresService';
import { presentacionesService } from '../../../services/presentacionesService';
import { useAuth } from '../../../hooks/useAuth';
import { usePagination } from '../../../hooks/usePagination';
import TablePagination from '../../../components/shared/TablePagination';
import { exportarComprasExcel } from '../../../utils/excelExport';

const moneda = (valor) =>
  `S/ ${Number(valor || 0).toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function ComprasPage() {
  const { isAdmin } = useAuth();
  const [compras, setCompras] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [presentaciones, setPresentaciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [busqueda, setBusqueda] = useState('');

  // Modal registrar compra
  const [modalRegistroAbierto, setModalRegistroAbierto] = useState(false);
  const [proveedorId, setProveedorId] = useState('');
  const [tipoComprobante, setTipoComprobante] = useState('NINGUNO');
  const [numeroComprobante, setNumeroComprobante] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [detalles, setDetalles] = useState([]); // [{ presentacion_id, cantidad, costo_unitario }]
  const [guardando, setGuardando] = useState(false);
  const [errorModal, setErrorModal] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');

  // Modal ver detalle
  const [compraDetalle, setCompraDetalle] = useState(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);

  // Exportación a Excel
  const [exportando, setExportando] = useState(false);

  // Modal anulación segura de compra
  const [compraAAnular, setCompraAAnular] = useState(null);
  const [anulando, setAnulando] = useState(false);
  const [errorAnular, setErrorAnular] = useState('');

  const cargarDatos = async () => {
    setCargando(true);
    setError(null);
    try {
      const [comprasData, provsData, presData] = await Promise.all([
        comprasService.listar(),
        proveedoresService.listar(),
        presentacionesService.listar(),
      ]);
      setCompras(comprasData);
      setProveedores(provsData.filter((p) => p.activo));
      setPresentaciones(presData.filter((p) => p.activo && p.producto_activo));
    } catch (err) {
      setError(err.message || 'Error al cargar el módulo de compras');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const comprasFiltradas = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    if (!q) return compras;
    return compras.filter(
      (c) =>
        (c.proveedor && c.proveedor.toLowerCase().includes(q)) ||
        (c.numero_comprobante && c.numero_comprobante.toLowerCase().includes(q)) ||
        (c.usuario && c.usuario.toLowerCase().includes(q)) ||
        String(c.id).includes(q),
    );
  }, [compras, busqueda]);

  // Paginación uniforme para Compras
  const paginationCompras = usePagination({
    items: comprasFiltradas,
    storageKey: 'historial_compras',
    initialPageSize: 10,
  });

  useEffect(() => {
    paginationCompras.resetPage();
  }, [busqueda]);

  const totalInvertido = compras.reduce((acc, c) => acc + Number(c.total || 0), 0);
  const totalRegistradas = compras.length;

  const abrirModalRegistro = () => {
    setProveedorId(proveedores[0]?.id ? String(proveedores[0].id) : '');
    setTipoComprobante('NINGUNO');
    setNumeroComprobante('');
    setObservaciones('');
    setDetalles([
      {
        presentacion_id: presentaciones[0]?.id ? String(presentaciones[0].id) : '',
        cantidad: 1,
        costo_unitario: '',
      },
    ]);
    setErrorModal('');
    setModalRegistroAbierto(true);
  };

  const agregarLineaDetalle = () => {
    setDetalles([
      ...detalles,
      {
        presentacion_id: presentaciones[0]?.id ? String(presentaciones[0].id) : '',
        cantidad: 1,
        costo_unitario: '',
      },
    ]);
  };

  const eliminarLineaDetalle = (index) => {
    setDetalles(detalles.filter((_, i) => i !== index));
  };

  const actualizarLinea = (index, campo, valor) => {
    const nuevos = [...detalles];
    nuevos[index] = { ...nuevos[index], [campo]: valor };
    setDetalles(nuevos);
  };

  const totalCalculado = useMemo(() => {
    return detalles.reduce((acc, d) => {
      const cant = Number(d.cantidad) || 0;
      const costo = Number(d.costo_unitario) || 0;
      return acc + cant * costo;
    }, 0);
  }, [detalles]);

  const handleRegistrarCompra = async (e) => {
    e.preventDefault();
    setErrorModal('');

    if (!proveedorId) {
      setErrorModal('Selecciona un proveedor válido.');
      return;
    }

    if (detalles.length === 0) {
      setErrorModal('Agrega al menos una presentación para registrar la compra.');
      return;
    }

    for (let i = 0; i < detalles.length; i++) {
      const d = detalles[i];
      if (!d.presentacion_id) {
        setErrorModal(`Fila ${i + 1}: Selecciona una presentación.`);
        return;
      }
      if (Number(d.cantidad) <= 0) {
        setErrorModal(`Fila ${i + 1}: La cantidad debe ser mayor a 0.`);
        return;
      }
      if (Number(d.costo_unitario) < 0 || d.costo_unitario === '') {
        setErrorModal(`Fila ${i + 1}: Indica un costo unitario válido.`);
        return;
      }
    }

    setGuardando(true);
    try {
      const payload = {
        proveedor_id: Number(proveedorId),
        tipo_comprobante: tipoComprobante,
        numero_comprobante: numeroComprobante.trim() || null,
        observaciones: observaciones.trim() || null,
        detalles: detalles.map((d) => ({
          presentacion_id: Number(d.presentacion_id),
          cantidad: Number(d.cantidad),
          costo_unitario: Number(d.costo_unitario),
        })),
      };

      await comprasService.registrar(payload);
      setMensajeExito('Compra y abastecimiento registrados con éxito');
      setModalRegistroAbierto(false);
      cargarDatos();
      setTimeout(() => setMensajeExito(''), 4000);
    } catch (err) {
      setErrorModal(err.message || 'Error al registrar la compra');
    } finally {
      setGuardando(false);
    }
  };

  const verDetalleCompra = async (id) => {
    setCargandoDetalle(true);
    try {
      const data = await comprasService.obtenerPorId(id);
      setCompraDetalle(data);
    } catch (err) {
      setError(err.message || 'No se pudo cargar el detalle de la compra');
    } finally {
      setCargandoDetalle(false);
    }
  };

  const handleExportarExcel = async () => {
    if (!comprasFiltradas.length) {
      setError('No hay compras para exportar con los filtros seleccionados.');
      return;
    }

    setExportando(true);
    try {
      await exportarComprasExcel({
        compras: comprasFiltradas,
        filtros: {
          busqueda: busqueda || null,
        },
        usuario: 'Laura Marcelo',
      });
    } catch (err) {
      console.error('Error al exportar compras a Excel:', err);
      setError(err.message || 'Error al generar la exportación de compras.');
    } finally {
      setExportando(false);
    }
  };

  const handleSolicitarAnular = (compra) => {
    setCompraAAnular(compra);
    setErrorAnular('');
  };

  const handleConfirmarAnular = async () => {
    if (!compraAAnular) return;

    setAnulando(true);
    setErrorAnular('');
    try {
      await comprasService.anular(compraAAnular.id);
      setMensajeExito(`Compra #${compraAAnular.id} anulada exitosamente y stock revertido en Kardex.`);
      setCompraAAnular(null);
      if (compraDetalle && String(compraDetalle.id) === String(compraAAnular.id)) {
        setCompraDetalle(null);
      }
      await cargarDatos();
      setTimeout(() => setMensajeExito(''), 4000);
    } catch (err) {
      console.error('Error al anular compra:', err);
      setErrorAnular(err.message || 'No se pudo anular la compra.');
    } finally {
      setAnulando(false);
    }
  };

  return (
    <div className="space-y-5 pb-6 text-slate-700 dark:text-text-primary">
      {/* ENCABEZADO */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-text-primary">
            Compras y Abastecimiento
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-text-secondary">
            Ingreso de mercadería, control de costos y compras a distribuidores.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cargarDatos}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs font-medium text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background"
          >
            <RefreshCw size={14} className={cargando ? 'animate-spin' : ''} />
            <span>Actualizar</span>
          </button>

          <button
            type="button"
            onClick={handleExportarExcel}
            disabled={exportando || cargando || comprasFiltradas.length === 0}
            className="flex items-center gap-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition disabled:opacity-50"
            title="Descargar reporte completo en formato Excel (.xlsx)"
          >
            {exportando ? (
              <Loader2 size={14} className="animate-spin text-emerald-600" />
            ) : (
              <Download size={14} className="text-emerald-600 dark:text-emerald-400" />
            )}
            <span>{exportando ? 'Generando...' : 'Descargar Excel'}</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={abrirModalRegistro}
              className="flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-violet-800"
            >
              <Plus size={16} />
              <span>Registrar compra</span>
            </button>
          )}
        </div>
      </div>

      {/* MENSAJES */}
      {mensajeExito && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{mensajeExito}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={cargarDatos}
            className="font-semibold underline hover:no-underline"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* TARJETAS RESUMEN */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
            <span>Total compras registradas</span>
            <ShoppingBag size={16} className="text-violet-600 dark:text-violet-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
            {totalRegistradas}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-text-secondary">
            Operaciones de ingreso de mercadería
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
            <span>Inversión total acumulada</span>
            <DollarSign size={16} className="text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
            {moneda(totalInvertido)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-text-secondary">
            Suma de compras registradas
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-border bg-surface p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-text-secondary">
            <span>Proveedores disponibles</span>
            <Building2 size={16} className="text-blue-600 dark:text-blue-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-800 dark:text-text-primary">
            {proveedores.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-text-secondary">
            Distribuidores activos
          </p>
        </div>
      </div>

      {/* BUSCADOR */}
      <div className="relative">
        <Search
          size={16}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-text-secondary"
        />
        <input
          type="text"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por proveedor, comprobante, usuario o ID..."
          className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface py-2.5 pl-10 pr-4 text-xs text-slate-800 dark:text-text-primary outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-100 dark:focus:ring-violet-950"
        />
      </div>

      {/* TABLA DE COMPRAS */}
      <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-border bg-surface shadow-sm">
        {cargando ? (
          <div className="flex flex-col items-center justify-center p-12 text-slate-400">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-violet-600 border-t-transparent" />
            <p className="mt-3 text-xs">Cargando compras...</p>
          </div>
        ) : comprasFiltradas.length === 0 ? (
          <div className="p-12 text-center text-slate-400 dark:text-text-secondary">
            <ShoppingBag size={36} className="mx-auto mb-2 opacity-30" />
            <p className="text-sm font-medium">No se encontraron compras</p>
            <p className="mt-1 text-xs">
              {busqueda ? 'No hay compras que coincidan con la búsqueda.' : 'Registra la primera compra a tus proveedores.'}
            </p>
          </div>
        ) : (
          <>
            {/* VISTA MÓVIL EN TARJETAS (MD:HIDDEN) */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-border">
              {paginationCompras.paginatedItems.map((c) => (
                <div key={`mob-compra-${c.id}`} className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-sm text-indigo-600 dark:text-indigo-400">
                      Compra #{c.id}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                        c.estado === 'REGISTRADA'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                      }`}
                    >
                      {c.estado}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-text-primary">
                        {c.proveedor_nombre || 'Proveedor general'}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-text-secondary mt-0.5">
                        {c.tipo_comprobante} {c.numero_comprobante ? `(${c.numero_comprobante})` : ''} · {formatearFechaHora(c.fecha_compra || c.creado_en)}
                      </p>
                    </div>
                    <span className="text-base font-extrabold text-slate-900 dark:text-white">
                      {moneda(c.total)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] text-slate-400">
                      Por: {c.usuario_nombre || 'Laura Marcelo'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => abrirDetalle(c.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-border px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-text-secondary hover:bg-slate-50"
                      >
                        <Eye size={12} />
                        <span>Ver</span>
                      </button>
                      {isAdmin && c.estado === 'REGISTRADA' && (
                        <button
                          type="button"
                          onClick={() => setCompraAAnular(c)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-100"
                        >
                          <Ban size={12} />
                          <span>Anular</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* VISTA ESCRITORIO EN TABLA (HIDDEN MD:BLOCK) */}
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 dark:border-border bg-slate-50 dark:bg-background/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-text-secondary">
                <tr>
                  <th className="px-5 py-3">ID</th>
                  <th className="px-5 py-3">Proveedor</th>
                  <th className="px-5 py-3">Comprobante</th>
                  <th className="px-5 py-3">Fecha</th>
                  <th className="px-5 py-3">Registrado por</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3 text-center">Estado</th>
                  <th className="px-5 py-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-border">
                {paginationCompras.paginatedItems.map((c) => (
                  <tr
                    key={c.id}
                    className="transition hover:bg-slate-50/70 dark:hover:bg-background/40"
                  >
                    <td className="px-5 py-3.5 font-mono font-bold text-slate-700 dark:text-text-primary">
                      #{c.id}
                    </td>

                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-800 dark:text-text-primary">
                        {c.proveedor}
                      </p>
                      {c.ruc && (
                        <p className="text-[11px] text-slate-400 dark:text-text-secondary font-mono">
                          RUC: {c.ruc}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-3.5">
                      <span className="inline-block rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:text-text-secondary">
                        {c.tipo_comprobante}
                      </span>
                      {c.numero_comprobante && (
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-text-secondary">
                          {c.numero_comprobante}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-3.5 text-slate-500 dark:text-text-secondary">
                      <div className="flex items-center gap-1.5">
                        <CalendarDays size={12} className="text-slate-400" />
                        <span>
                          {new Date(c.fecha_compra).toLocaleDateString('es-PE', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                    </td>

                    <td className="px-5 py-3.5 text-slate-600 dark:text-text-secondary">
                      {c.usuario}
                    </td>

                    <td className="px-5 py-3.5 text-right font-bold text-slate-800 dark:text-text-primary">
                      {moneda(c.total)}
                    </td>

                    <td className="px-5 py-3.5 text-center">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          c.estado === 'ANULADA'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            c.estado === 'ANULADA' ? 'bg-rose-500' : 'bg-emerald-500'
                          }`}
                        />
                        <span>{c.estado || 'REGISTRADA'}</span>
                      </span>
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => verDetalleCompra(c.id)}
                          title="Ver detalle de la compra"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-text-secondary hover:border-violet-400 hover:text-violet-600"
                        >
                          <Eye size={13} />
                          <span>Ver</span>
                        </button>
                        {isAdmin && c.estado !== 'ANULADA' && (
                          <button
                            type="button"
                            onClick={() => handleSolicitarAnular(c)}
                            title="Anular compra y revertir existencias"
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/40 px-2 py-1 text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-100 hover:border-rose-300 transition"
                          >
                            <Ban size={12} />
                            <span>Anular</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <TablePagination
            page={paginationCompras.page}
            totalPages={paginationCompras.totalPages}
            totalItems={paginationCompras.totalItems}
            pageSize={paginationCompras.pageSize}
            onPageChange={paginationCompras.setPage}
            onPageSizeChange={paginationCompras.setPageSize}
            startIndex={paginationCompras.startIndex}
            endIndex={paginationCompras.endIndex}
            itemName="compras"
            disabled={cargando}
          />
        </>
      )}
      </div>

      {/* MODAL REGISTRAR COMPRA */}
      {modalRegistroAbierto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/60 p-4 backdrop-blur-sm overflow-y-auto"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !guardando) setModalRegistroAbierto(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-border bg-surface p-6 shadow-2xl my-8 max-h-[90vh] flex flex-col"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-border pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                  <ShoppingBag size={17} />
                </div>
                <h3 className="text-base font-bold text-slate-800 dark:text-text-primary">
                  Registrar nueva compra
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalRegistroAbierto(false)}
                disabled={guardando}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-background"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleRegistrarCompra} className="mt-4 space-y-4 overflow-y-auto pr-1 flex-1">
              {errorModal && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                  {errorModal}
                </div>
              )}

              {/* DATOS DE LA CABECERA */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-text-primary">
                    Proveedor *
                  </label>
                  <select
                    required
                    value={proveedorId}
                    onChange={(e) => setProveedorId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs text-slate-800 dark:text-text-primary outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-100 dark:focus:ring-violet-950"
                  >
                    {proveedores.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} {p.ruc ? `(${p.ruc})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-text-primary">
                    Comprobante
                  </label>
                  <select
                    value={tipoComprobante}
                    onChange={(e) => setTipoComprobante(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs text-slate-800 dark:text-text-primary outline-none focus:border-violet-600"
                  >
                    <option value="NINGUNO">Ninguno / Ticket</option>
                    <option value="BOLETA">Boleta</option>
                    <option value="FACTURA">Factura</option>
                    <option value="OTRO">Otro</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-text-primary">
                    N° Comprobante
                  </label>
                  <input
                    type="text"
                    value={numeroComprobante}
                    onChange={(e) => setNumeroComprobante(e.target.value)}
                    placeholder="F001-000123"
                    className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs text-slate-800 dark:text-text-primary outline-none focus:border-violet-600"
                  />
                </div>
              </div>

              {/* DETALLES DE COMPRA */}
              <div className="space-y-2 border-t border-slate-100 dark:border-border pt-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-text-secondary">
                    Presentaciones a ingresar
                  </h4>
                  <button
                    type="button"
                    onClick={agregarLineaDetalle}
                    className="flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-700 hover:bg-violet-100 dark:border-violet-900 dark:bg-violet-950/60 dark:text-violet-300"
                  >
                    <Plus size={13} />
                    <span>Agregar línea</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {detalles.map((d, index) => (
                    <div
                      key={index}
                      className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 dark:border-border bg-slate-50/50 dark:bg-background/40 p-2.5"
                    >
                      <div className="flex-1 min-w-[160px]">
                        <label className="block text-[10px] text-slate-400 mb-0.5">
                          Presentación
                        </label>
                        <select
                          required
                          value={d.presentacion_id}
                          onChange={(e) => actualizarLinea(index, 'presentacion_id', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-border bg-surface px-2 py-1.5 text-xs text-slate-800 dark:text-text-primary outline-none focus:border-violet-600"
                        >
                          {presentaciones.map((pres) => (
                            <option key={pres.id} value={pres.id}>
                              {pres.producto} — {pres.nombre}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="w-24">
                        <label className="block text-[10px] text-slate-400 mb-0.5">
                          Cantidad
                        </label>
                        <input
                          type="number"
                          step="0.001"
                          min="0.001"
                          required
                          value={d.cantidad}
                          onChange={(e) => actualizarLinea(index, 'cantidad', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-border bg-surface px-2 py-1.5 text-xs text-slate-800 dark:text-text-primary text-right outline-none focus:border-violet-600"
                        />
                      </div>

                      <div className="w-28">
                        <label className="block text-[10px] text-slate-400 mb-0.5">
                          Costo Unit. (S/)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          value={d.costo_unitario}
                          onChange={(e) => actualizarLinea(index, 'costo_unitario', e.target.value)}
                          placeholder="0.00"
                          className="w-full rounded-lg border border-slate-200 dark:border-border bg-surface px-2 py-1.5 text-xs text-slate-800 dark:text-text-primary text-right outline-none focus:border-violet-600"
                        />
                      </div>

                      <div className="w-24 text-right pt-3">
                        <span className="text-xs font-bold text-slate-800 dark:text-text-primary">
                          {moneda((Number(d.cantidad) || 0) * (Number(d.costo_unitario) || 0))}
                        </span>
                      </div>

                      {detalles.length > 1 && (
                        <div className="pt-3">
                          <button
                            type="button"
                            onClick={() => eliminarLineaDetalle(index)}
                            className="rounded-lg p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* OBSERVACIONES Y TOTAL */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-100 dark:border-border pt-3">
                <div className="flex-1 w-full">
                  <input
                    type="text"
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    placeholder="Observaciones de la compra (opcional)..."
                    className="w-full rounded-xl border border-slate-200 dark:border-border bg-surface px-3 py-2 text-xs text-slate-800 dark:text-text-primary outline-none focus:border-violet-600"
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-slate-500">Total a pagar:</span>
                  <span className="text-lg font-bold text-slate-900 dark:text-text-primary">
                    {moneda(totalCalculado)}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-border shrink-0">
                <button
                  type="button"
                  disabled={guardando}
                  onClick={() => setModalRegistroAbierto(false)}
                  className="rounded-lg border border-slate-200 dark:border-border px-4 py-2 text-xs font-medium text-slate-600 dark:text-text-secondary hover:bg-slate-50 dark:hover:bg-background"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-violet-800 disabled:opacity-50"
                >
                  {guardando ? (
                    <>
                      <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      <span>Guardando compra...</span>
                    </>
                  ) : (
                    <span>Registrar e ingresar stock</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CONSULTAR DETALLE DE COMPRA */}
      {compraDetalle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/60 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCompraDetalle(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-border bg-surface p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-border pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-800 dark:text-text-primary">
                  Compra #{compraDetalle.id}
                </h3>
                <p className="text-xs text-slate-400">
                  {new Date(compraDetalle.fecha_compra).toLocaleString('es-PE')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompraDetalle(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-background"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-400 block">Proveedor:</span>
                <span className="font-semibold text-slate-800 dark:text-text-primary">
                  {compraDetalle.proveedor}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Comprobante:</span>
                <span className="font-semibold text-slate-800 dark:text-text-primary">
                  {compraDetalle.tipo_comprobante} {compraDetalle.numero_comprobante ? `(${compraDetalle.numero_comprobante})` : ''}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Registrado por:</span>
                <span className="text-slate-700 dark:text-text-primary">
                  {compraDetalle.usuario}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Estado:</span>
                <span className="font-semibold text-emerald-600">
                  {compraDetalle.estado}
                </span>
              </div>
            </div>

            <div className="border rounded-xl border-slate-100 dark:border-border overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-background/50 text-[10px] text-slate-400 uppercase">
                  <tr>
                    <th className="p-2.5">Producto / Presentación</th>
                    <th className="p-2.5 text-right">Cant.</th>
                    <th className="p-2.5 text-right">Costo</th>
                    <th className="p-2.5 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-border">
                  {compraDetalle.detalles?.map((item) => (
                    <tr key={item.id}>
                      <td className="p-2.5 font-medium text-slate-800 dark:text-text-primary">
                        {item.producto} <span className="text-slate-400">({item.presentacion})</span>
                      </td>
                      <td className="p-2.5 text-right font-mono">{Number(item.cantidad)}</td>
                      <td className="p-2.5 text-right font-mono">{moneda(item.costo_unitario)}</td>
                      <td className="p-2.5 text-right font-bold text-slate-800 dark:text-text-primary">
                        {moneda(item.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-border text-sm">
              <span className="font-medium text-slate-600 dark:text-text-secondary">Total Compra:</span>
              <span className="text-lg font-bold text-slate-900 dark:text-text-primary">
                {moneda(compraDetalle.total)}
              </span>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div>
                {isAdmin && compraDetalle.estado !== 'ANULADA' && (
                  <button
                    type="button"
                    onClick={() => {
                      const cParaAnular = compraDetalle;
                      setCompraDetalle(null);
                      handleSolicitarAnular(cParaAnular);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 transition"
                  >
                    <Ban size={14} />
                    <span>Anular compra</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setCompraDetalle(null)}
                className="rounded-lg bg-slate-100 dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-text-primary hover:bg-slate-200"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMACIÓN ANULACIÓN SEGURA */}
      {compraAAnular && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={() => !anulando && setCompraAAnular(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-[#181a33] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
                <AlertTriangle size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  ¿Confirmas anular la compra #{compraAAnular.id}?
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Esta acción revertirá las existencias en inventario y registrará un movimiento de salida por auditoría en Kardex.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 dark:border-[#272948] bg-slate-50 dark:bg-[#141529] p-3 text-xs space-y-1">
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Proveedor:</span>
                <span className="font-semibold">{compraAAnular.proveedor}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Total:</span>
                <span className="font-bold font-mono">{moneda(compraAAnular.total)}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Fecha:</span>
                <span>{new Date(compraAAnular.fecha_compra).toLocaleString('es-PE')}</span>
              </div>
            </div>

            {errorAnular && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 flex items-start gap-2">
                <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-600" />
                <span>{errorAnular}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-[#272948]">
              <button
                type="button"
                disabled={anulando}
                onClick={() => setCompraAAnular(null)}
                className="rounded-xl bg-slate-100 dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 transition disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={anulando}
                onClick={handleConfirmarAnular}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition disabled:opacity-50"
              >
                {anulando ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Revirtiendo...</span>
                  </>
                ) : (
                  <>
                    <Ban size={14} />
                    <span>Confirmar anulación</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
