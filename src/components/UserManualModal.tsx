import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Calendar,
  ClipboardList,
  DatabaseBackup,
  FileText,
  Pill,
  Search,
  User,
  X,
} from 'lucide-react';
import {NavSection} from '../types';

export type ManualQuickAction =
  | {type: 'nav'; section: NavSection}
  | {type: 'profiles'}
  | {type: 'backup'}
  | {type: 'new-entry'};

interface ManualStep {
  title: string;
  detail: string;
}

interface ManualChapter {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{className?: string}>;
  summary: string;
  steps: ManualStep[];
  tips: string[];
  actionLabel?: string;
  action?: ManualQuickAction;
}

const MANUAL_CHAPTERS: ManualChapter[] = [
  {
    id: 'inicio-perfiles',
    number: '01',
    title: 'Primeros pasos y Perfiles',
    subtitle: 'Pacientes, modo oscuro e instalación offline',
    icon: User,
    summary:
      'Pastillerito permite administrar la salud de una o varias personas desde un mismo dispositivo, guardando toda la información de manera local y sin necesidad de conexión a internet.',
    steps: [
      {
        title: 'Cambiar, editar o crear perfiles de pacientes',
        detail:
          'En la barra superior debajo del menú, toca el botón con el nombre del paciente activo o "Ver perfil" para consultar su ficha completa. Desde "Perfiles de Pacientes" puedes elegir otro perfil, ver sus datos, editarlos o pulsar "Agregar nuevo perfil" para personalizar el ícono de pastilla (o subir una imagen propia), el color identificatorio, nombre completo, vínculo, fecha de nacimiento, grupo sanguíneo, alergias, obra social y número de afiliado, patologías con fecha de diagnóstico, contactos de llamada de emergencia y notas.',
      },
      {
        title: 'Alternar modo claro y modo oscuro',
        detail:
          'Usa el botón con el ícono de luna o sol en la barra superior para adaptar la lectura según la iluminación del ambiente. La preferencia queda guardada automáticamente.',
      },
      {
        title: 'Instalar como aplicación (PWA)',
        detail:
          'Cuando tu navegador lo habilite, verás el botón "Instalar app" para usar Pastillerito como programa independiente en tu computadora o teléfono. En iPhone o iPad (Safari), toca "Instalar iOS" y sigue los pasos de Compartir → Agregar a inicio.',
      },
      {
        title: 'Trabajo sin conexión a internet',
        detail:
          'Si pierdes conexión, verás un aviso de "Modo sin conexión — Datos locales activos". Puedes seguir consultando estudios, registrando tomas, editando tratamientos y agendando eventos con normalidad.',
      },
    ],
    tips: [
      'Cada perfil mantiene de forma independiente su propio stock de medicamentos, historia clínica, tratamientos y almanaque.',
      'Si cargas alergias en el perfil, aparecerán visibles como recordatorio en la barra superior.',
    ],
    actionLabel: 'Abrir perfiles de pacientes',
    action: {type: 'profiles'},
  },
  {
    id: 'medicamentos',
    number: '02',
    title: 'Stock y Tomas de Medicamentos',
    subtitle: 'Inventario, consumo diario y alertas de reposición',
    icon: Pill,
    summary:
      'Lleva el control exacto de cuántas unidades quedan de cada medicamento, registra cada toma con un clic y anticipa cuándo necesitas reponer o pedir una nueva receta.',
    steps: [
      {
        title: 'Agregar un medicamento al stock y sus lotes',
        detail:
          'Ingresa en la pestaña "Medicamentos" y pulsa "Nuevo medicamento". Completa el nombre comercial, principio activo/droga, dosis (ej. 50 mg), unidad, cantidad por toma, horarios y alerta mínima. Puedes cargar uno o varios lotes con su número de lote, cantidad y fecha de vencimiento; el stock total se calcula automáticamente.',
      },
      {
        title: 'Control de lotes, vencimientos e historial',
        detail:
          'Pulsa el botón "Lotes" en la tarjeta del medicamento para agregar nuevos lotes, revisar las fechas de vencimiento y consultar el historial completo de altas, reposiciones, consumos y ajustes. Al registrar una toma, se descuenta primero del lote con vencimiento más próximo.',
      },
      {
        title: 'Registrar una toma',
        detail:
          'En la tarjeta del medicamento, pulsa "Registrar toma (-X)". El sistema descuenta automáticamente la dosis configurada del stock disponible (y del lote próximo a vencer) y guarda la fecha y hora en el panel lateral "Últimas tomas registradas".',
      },
      {
        title: 'Reponer unidades y controlar alertas',
        detail:
          'Cuando compres una nueva caja o frasco, pulsa "Reponer", indica cuántas unidades sumar y, si deseas, registra el número de lote y fecha de vencimiento. Si el stock iguala o baja de la alerta mínima, el medicamento pasa a estado "Stock bajo" o "Sin stock" y aparece en el filtro "Reponer".',
      },
      {
        title: 'Pausar o reanudar un medicamento',
        detail:
          'Si suspendiste temporalmente un medicamento pero quieres conservar su stock guardado, pulsa "Pausar" en su tarjeta. Mientras esté en pausa no aparecerá en la vista ni en el panel de "Tomas diarias" ni generará alertas de stock bajo; puedes volver a activarlo en cualquier momento con "Reanudar".',
      },
      {
        title: 'Alarma sonora y música personalizada',
        detail:
          'Al llegar la hora programada de cualquier medicamento activo, suena la alarma con un aviso para registrar la toma, posponer o detener. Desde "Alarma y música" (o el botón "Alarma activa" en la barra superior) puedes elegir entre varias melodías integradas o subir tu propia canción o sonido MP3/WAV/M4A.',
      },
      {
        title: 'Buscar, editar y exportar a PDF',
        detail:
          'Usa el buscador para filtrar por nombre comercial, droga o notas. También puedes modificar datos con el botón de edición, eliminar registros o pulsar "Exportar PDF" para obtener un listado impreso actualizado.',
      },
    ],
    tips: [
      'Pastillerito calcula los días restantes estimados (~X días restantes) combinando la cantidad por toma y la cantidad de horarios diarios.',
      'Si el stock actual es menor que la cantidad por toma, el botón "Registrar toma" se deshabilita para evitar valores negativos.',
    ],
    actionLabel: 'Ir a Medicamentos',
    action: {type: 'nav', section: 'medicamentos'},
  },
  {
    id: 'historia-clinica',
    number: '03',
    title: 'Historia Clínica y Adjuntos',
    subtitle: 'Consultas, estudios, rutas y visor integrado',
    icon: FileText,
    summary:
      'Centraliza consultas médicas, análisis de laboratorio, diagnósticos, recetas, vacunas y guardias junto con sus archivos PDF, imágenes o textos para consultarlos cuando los necesites.',
    steps: [
      {
        title: 'Crear una nueva entrada clínica',
        detail:
          'Pulsa el botón "Nueva entrada" en la barra superior (disponible desde cualquier pantalla) o "Nueva entrada clínica". Elige la fecha, el tipo de registro, título o motivo, especialidad, médico, centro/laboratorio y un resumen clínico.',
      },
      {
        title: 'Adjuntar estudios y guardar la ruta',
        detail:
          'Dentro de "Referencia de estudio / archivo adjunto", puedes anotar el código o protocolo del estudio y luego pulsar "Buscar archivo para adjuntar" (o arrastrar el archivo al recuadro). Puedes adjuntar uno o varios PDFs, imágenes o documentos de texto, y editar su etiqueta de referencia o ruta.',
      },
      {
        title: 'Ver, descargar o copiar la ruta de un archivo',
        detail:
          'En "Historia Clínica" puedes alternar entre "Entradas clínicas" y "Archivos adjuntos". En cualquiera de las dos vistas, pulsa "Ver archivo" para abrir el visor integrado (con cambio de página y zoom para PDFs, zoom y rotación para imágenes, y lectura para textos), copiar la ruta o descargar el archivo.',
      },
      {
        title: 'Filtrar, buscar y exportar historia completa',
        detail:
          'Filtra por categoría (Estudios, Consultas, Recetas, Diagnósticos, Vacunas) o busca por título, profesional, código de referencia o nombre/ruta de archivo. Pulsa "Exportar PDF" para generar un resumen documental.',
      },
    ],
    tips: [
      'Al adjuntar un único archivo cuando el título aún está vacío, Pastillerito sugiere automáticamente un título limpio basado en el nombre del archivo.',
      'Todos los archivos adjuntos se conservan localmente en el dispositivo para poder abrirlos incluso sin internet.',
    ],
    actionLabel: 'Ir a Historia Clínica',
    action: {type: 'nav', section: 'historia'},
  },
  {
    id: 'tratamientos',
    number: '04',
    title: 'Tratamientos Médicos',
    subtitle: 'Esquemas terapéuticos vinculados al stock',
    icon: ClipboardList,
    summary:
      'Organiza tratamientos completos por diagnóstico o período, vinculando los medicamentos necesarios directamente desde tu inventario.',
    steps: [
      {
        title: 'Crear un tratamiento',
        detail:
          'En la sección "Tratamientos", pulsa "Nuevo tratamiento". Carga el nombre del esquema (ej. Esquema antibiótico 7 días), condición o diagnóstico, profesional que indica, fecha de inicio, fecha de fin estimado e instrucciones.',
      },
      {
        title: 'Vincular medicamentos del stock o crear uno nuevo',
        detail:
          'En "Vincular medicamentos del stock", abre la lista desplegable para elegir cualquier medicamento ya cargado en el perfil. Si el medicamento todavía no existe en tu inventario, elige "+ Agregar medicamento nuevo al stock..." en la lista o pulsa el botón "Nuevo medicamento" para cargarlo y vincularlo en el momento.',
      },
      {
        title: 'Gestionar medicamentos vinculados y estado',
        detail:
          'Puedes vincular varios medicamentos a un mismo tratamiento o quitar alguno tocando la "×" junto a su nombre. Luego, desde el listado principal, cambia el estado entre "Activo", "En pausa" o "Completado" según avance la indicación médica.',
      },
    ],
    tips: [
      'Los medicamentos creados desde "Nuevo tratamiento" quedan guardados automáticamente en la pestaña "Medicamentos" para controlar su stock y registrar tomas.',
    ],
    actionLabel: 'Ir a Tratamientos',
    action: {type: 'nav', section: 'tratamientos'},
  },
  {
    id: 'almanaque',
    number: '05',
    title: 'Almanaque Médico',
    subtitle: 'Turnos, controles y sincronización con historia clínica',
    icon: Calendar,
    summary:
      'Visualiza en un calendario mensual tus próximos turnos médicos, estudios programados, renovaciones de recetas y controles, junto con las entradas clínicas de cada fecha.',
    steps: [
      {
        title: 'Explorar días y navegar entre meses',
        detail:
          'Usa las flechas o el botón "Hoy" para moverte por el calendario. Cada casilla muestra la cantidad de eventos agendados ("ev.") y de entradas de historia clínica ("hc") registradas en esa fecha.',
      },
      {
        title: 'Agendar un nuevo evento y alarma anticipada',
        detail:
          'Selecciona un día en la grilla y pulsa "Agendar evento" (o "Agregar" en el panel "Agenda del día"). Indica título, fecha, hora, categoría (Turno médico, Estudio, Renovar receta, Control o Farmacia), lugar y configura la alarma eligiendo cuántos días antes debe sonar y qué melodía o archivo MP3 reproducir.',
      },
      {
        title: 'Marcar realizados o eliminar',
        detail:
          'En la agenda del día seleccionado, toca el botón de verificación (✓) para marcar un turno o tarea como completada, o el ícono de papelera para eliminarlo.',
      },
    ],
    tips: [
      'No hace falta duplicar turnos pasados si ya cargaste la consulta en Historia Clínica: aparecerán automáticamente en el día correspondiente del almanaque.',
    ],
    actionLabel: 'Ir al Almanaque',
    action: {type: 'nav', section: 'almanaque'},
  },
  {
    id: 'calculadoras',
    number: '06',
    title: 'Calculadoras de Dosis y Stock',
    subtitle: 'Cobertura de stock, simulación y conversión de jarabes',
    icon: Calculator,
    summary:
      'Herramientas rápidas para verificar cuántos días alcanza tu stock guardado, simular la duración de un envase y convertir miligramos a mililitros en suspensiones orales.',
    steps: [
      {
        title: 'Días de medicación según tu stock guardado',
        detail:
          'Ingresa la cantidad de días a cubrir para ver de inmediato el balance de todos tus medicamentos guardados y actualizar o sumar unidades al stock con un clic.',
      },
      {
        title: 'Simulador individual de stock',
        detail:
          'Ingresa las unidades disponibles, unidades por toma y tomas por día para obtener al instante cuántos días dura un envase y la fecha aproximada de agotamiento.',
      },
      {
        title: 'Conversor jarabe (mg → mL)',
        detail:
          'Carga la dosis indicada en miligramos y la concentración impresa en el envase (por ejemplo, 250 mg cada 5 mL) para saber cuántos mililitros corresponden administrar.',
      },
    ],
    tips: [
      'Las calculadoras son herramientas de apoyo orientativas: confirma siempre cualquier dosis o cambio con la indicación de tu médico o farmacéutico.',
    ],
    actionLabel: 'Ir a Calculadoras',
    action: {type: 'nav', section: 'calculadoras'},
  },
  {
    id: 'respaldo',
    number: '07',
    title: 'Respaldo JSON y Privacidad',
    subtitle: 'Copias de seguridad portables y restauración',
    icon: DatabaseBackup,
    summary:
      'Toda tu información médica permanece exclusivamente en tu navegador. Usa el respaldo JSON para guardar una copia completa o trasladar tus datos a otro equipo.',
    steps: [
      {
        title: 'Exportar una copia de seguridad completa',
        detail:
          'Pulsa "Respaldo JSON" en la barra superior. Mantén marcada la opción "Incluir copia binaria de los archivos clínicos adjuntos" si deseas respaldar también los PDFs, imágenes y textos adjuntos, y pulsa "Exportar JSON".',
      },
      {
        title: 'Restaurar datos desde un respaldo',
        detail:
          'En el mismo cuadro de "Respaldo JSON Offline", pulsa "Restaurar JSON" y selecciona un archivo ".json" exportado previamente por Pastillerito para recuperar perfiles, stock, tratamientos, almanaque, historia y adjuntos.',
      },
    ],
    tips: [
      'Se recomienda exportar un respaldo JSON periódicamente (por ejemplo, una vez al mes o luego de cargar estudios importantes) y guardarlo en un lugar seguro.',
      'Si borras los datos del navegador o cambias de dispositivo, el archivo JSON te permite recuperar toda la historia sin pérdidas.',
    ],
    actionLabel: 'Abrir Respaldo JSON',
    action: {type: 'backup'},
  },
];

interface UserManualModalProps {
  onClose: () => void;
  onAction: (action: ManualQuickAction) => void;
}

export const UserManualModal: React.FC<UserManualModalProps> = ({onClose, onAction}) => {
  const [activeChapterId, setActiveChapterId] = useState<string>(MANUAL_CHAPTERS[0].id);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return MANUAL_CHAPTERS;
    return MANUAL_CHAPTERS.filter((ch) => {
      const inHeader =
        ch.title.toLowerCase().includes(q) ||
        ch.subtitle.toLowerCase().includes(q) ||
        ch.summary.toLowerCase().includes(q);
      const inSteps = ch.steps.some(
        (s) => s.title.toLowerCase().includes(q) || s.detail.toLowerCase().includes(q)
      );
      const inTips = ch.tips.some((t) => t.toLowerCase().includes(q));
      return inHeader || inSteps || inTips;
    });
  }, [searchQuery]);

  const selectedChapter = useMemo(() => {
    const found = filteredChapters.find((c) => c.id === activeChapterId);
    return found ?? filteredChapters[0] ?? null;
  }, [filteredChapters, activeChapterId]);

  const handleQuickAction = (action: ManualQuickAction) => {
    onClose();
    onAction(action);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Manual de usuario de Pastillerito"
    >
      <div className="flex h-[92vh] sm:h-[86vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Top Modal Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png"
              alt="Logo Pastillerito"
              className="h-10 w-10 shrink-0 rounded-xl object-contain ring-1 ring-slate-200/80 dark:ring-slate-700/80"
            />
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-slate-900 dark:text-slate-100">
                Manual de usuario — Pastillerito
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                Guía completa paso a paso para aprovechar todas las funciones del programa
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar en el manual..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar manual"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mobile Chapter Selector */}
        <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/60 md:hidden">
          {filteredChapters.map((ch) => {
            const active = selectedChapter?.id === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setActiveChapterId(ch.id)}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                <span className="font-mono tabular-nums">{ch.number}.</span>
                <span>{ch.title}</span>
              </button>
            );
          })}
        </div>

        {/* Main 2-Column Manual Body */}
        <div className="flex flex-1 overflow-hidden">
          {/* Desktop Chapter Sidebar */}
          <aside className="hidden w-72 shrink-0 overflow-y-auto border-r border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40 md:block">
            <p className="px-3 pb-2 pt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Índice de secciones ({filteredChapters.length})
            </p>
            <nav className="space-y-1">
              {filteredChapters.map((ch) => {
                const active = selectedChapter?.id === ch.id;
                const Icon = ch.icon;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setActiveChapterId(ch.id)}
                    className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'bg-white text-blue-600 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:text-blue-400 dark:ring-slate-700'
                        : 'text-slate-700 hover:bg-white/70 dark:text-slate-300 dark:hover:bg-slate-900/50'
                    }`}
                  >
                    <Icon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold">
                        <span className="mr-1.5 font-mono tabular-nums text-slate-400">
                          {ch.number}.
                        </span>
                        {ch.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {ch.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Chapter Content Area */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-7">
            {!selectedChapter ? (
              <div className="py-16 text-center">
                <Search className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" />
                <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  No se encontraron temas para "{searchQuery}"
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Prueba buscando palabras como "stock", "adjuntar", "tratamiento", "PDF" o "respaldo".
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-4 h-9 rounded-xl border border-blue-200 bg-blue-50/70 px-4 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
                >
                  Limpiar búsqueda
                </button>
              </div>
            ) : (
              <div className="mx-auto max-w-2xl space-y-6">
                {/* Chapter Heading */}
                <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-mono text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                      Sección {selectedChapter.number} de {String(MANUAL_CHAPTERS.length).padStart(2, '0')}
                    </p>
                    {selectedChapter.action && selectedChapter.actionLabel && (
                      <button
                        type="button"
                        onClick={() => handleQuickAction(selectedChapter.action!)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
                      >
                        {selectedChapter.actionLabel}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <h3 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    {selectedChapter.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {selectedChapter.summary}
                  </p>
                </div>

                {/* Step-by-step instructions */}
                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Cómo se utiliza paso a paso
                  </h4>
                  <ol className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                    {selectedChapter.steps.map((step, index) => (
                      <li key={step.title} className="p-4 sm:p-5">
                        <div className="flex items-start gap-3.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-mono text-xs font-bold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {index + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <h5 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                              {step.title}
                            </h5>
                            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                              {step.detail}
                            </p>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Practical Tips */}
                {selectedChapter.tips.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-950/60">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Recomendaciones útiles
                    </h4>
                    <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {selectedChapter.tips.map((tip) => (
                        <li key={tip} className="flex items-start gap-2">
                          <span aria-hidden="true" className="font-bold text-blue-600 dark:text-blue-400">
                            ·
                          </span>
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Chapter Footer Pagination */}
                <div className="flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
                  {(() => {
                    const idx = filteredChapters.findIndex((c) => c.id === selectedChapter.id);
                    const prev = idx > 0 ? filteredChapters[idx - 1] : null;
                    const next =
                      idx >= 0 && idx < filteredChapters.length - 1
                        ? filteredChapters[idx + 1]
                        : null;
                    return (
                      <>
                        {prev ? (
                          <button
                            type="button"
                            onClick={() => setActiveChapterId(prev.id)}
                            className="h-9 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
                          >
                            ← {prev.number}. {prev.title}
                          </button>
                        ) : (
                          <span />
                        )}
                        {next ? (
                          <button
                            type="button"
                            onClick={() => setActiveChapterId(next.id)}
                            className="h-9 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 hover:bg-blue-100/80 dark:border-blue-800/70 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50"
                          >
                            {next.number}. {next.title} →
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={onClose}
                            className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
                          >
                            Cerrar manual
                          </button>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
