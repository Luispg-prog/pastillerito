import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowRight,
  Bell,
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
    subtitle: 'Inicio en Stock, pacientes, cuidador y configuración',
    icon: User,
    summary:
      'Pastillerito permite administrar la salud de una o varias personas desde un mismo dispositivo, guardando toda la información localmente y abriendo siempre en la sección Stock (pestaña Toma) para acceder de inmediato a las tomas diarias.',
    steps: [
      {
        title: 'Cambiar, ver o editar perfiles de pacientes',
        detail:
          'En la barra superior debajo del menú, toca el nombre del paciente activo o "Ver perfil" para consultar su ficha completa. Desde "Perfiles de Pacientes" puedes elegir otro perfil, editarlo o agregar uno nuevo con ícono o foto propia, color identificatorio, fecha de nacimiento, grupo sanguíneo, alergias, obra social y número de afiliado, patologías con fecha de diagnóstico, contactos de emergencia y notas.',
      },
      {
        title: 'Agregar el número del cuidador en el perfil',
        detail:
          'Dentro de "Editar perfil" puedes cargar el nombre y número SMS / WhatsApp del cuidador para tenerlo accesible desde "Ver perfil" al momento de llamar o escribirle.',
      },
      {
        title: 'Menú Configuración en modo celular',
        detail:
          'En la barra de tareas inferior del teléfono encontrarás el botón con la ruedita y la etiqueta "Config." que agrupa Alarma y música, Manual de usuario, Respaldo JSON y el cambio entre modo claro y oscuro.',
      },
      {
        title: 'Instalar como aplicación (PWA) y uso offline',
        detail:
          'Cuando tu navegador lo permita, toca "Instalar app" (o "Instalar iOS" en Safari → Compartir → Agregar a inicio) para usar Pastillerito como app independiente. Todos los datos y archivos adjuntos quedan guardados en tu dispositivo para funcionar sin internet.',
      },
    ],
    tips: [
      'Cada perfil mantiene de forma independiente sus medicamentos, tomas, historia clínica, tratamientos y almanaque.',
      'La vista en modo celular está adaptada con letras más legibles, listas desplegables de filtros y botones amplios.',
      'Si cargas alergias en el perfil, aparecerán visibles en la barra superior como recordatorio rápido.',
    ],
    actionLabel: 'Abrir perfiles de pacientes',
    action: {type: 'profiles'},
  },
  {
    id: 'medicamentos',
    number: '02',
    title: 'Toma y Stock de Medicamentos',
    subtitle: 'Pestañas Toma y Stock, agrupación diaria y control de lotes',
    icon: Pill,
    summary:
      'Al abrir Pastillerito entras directo a la sección Stock, dividida en dos pestañas: Toma (para confirmar las tomas diarias) y Stock (para gestionar todos tus medicamentos, lotes e historial).',
    steps: [
      {
        title: 'Pestaña Toma: Tomas diarias agrupadas',
        detail:
          'Es la primera pestaña y muestra tus medicamentos activos agrupados. Usa el selector superior para alternar entre "Por horario" (cada hora con sus medicamentos ordenados por nombre) y "Por nombre" (cada medicamento con todos sus horarios ordenados cronológicamente).',
      },
      {
        title: 'Botón Tomar y reactivación al día siguiente',
        detail:
          'Al tocar "Tomar", el sistema descuenta la dosis del stock (priorizando el lote con vencimiento más próximo) y el botón cambia a gris ("Tomado") quedando desactivado hasta el día siguiente, cuando vuelve a activarse automáticamente. En la vista "Por horario", cada hora se marca por separado.',
      },
      {
        title: 'Pestaña Stock: todos los medicamentos y Últimas tomas',
        detail:
          'Reúne los botones "Exportar PDF" y "Nuevo medicamento", el buscador, los filtros (en modo celular se abren en una lista desplegable con Todos, Tomas diarias, Reponer y Pausados), las tarjetas de cada medicamento y el bloque "Últimas tomas registradas".',
      },
      {
        title: 'Agregar medicamentos, lotes y vencimientos',
        detail:
          'En la pestaña Stock pulsa "Nuevo medicamento". Completa nombre comercial, droga, dosis, unidad, cantidad por toma, horarios y stock mínimo. Puedes cargar uno o varios lotes con número de lote y fecha de vencimiento; el stock total se calcula automáticamente.',
      },
      {
        title: 'Reponer, pausar, reanudar y revisar lotes',
        detail:
          'En cada tarjeta puedes usar "Registrar toma (-X)", "Reponer" (sumar unidades y nuevo lote), "Lotes" (ver vencimientos e historial), "Pausar" / "Reanudar" (si suspendes temporalmente un medicamento sin borrar su stock), editar o eliminar.',
      },
      {
        title: 'Exportar listado en PDF',
        detail:
          'Dentro de la pestaña Stock pulsa "Exportar PDF" para generar y descargar un listado actualizado de tus medicamentos.',
      },
    ],
    tips: [
      'Los medicamentos en pausa no aparecen en "Tomas diarias" ni generan alertas de stock bajo.',
      'Pastillerito estima los días restantes (~X días restantes) según la dosis y la cantidad de horarios diarios.',
      'Si el stock disponible es menor que la dosis por toma, el botón "Tomar" se deshabilita para evitar números negativos.',
    ],
    actionLabel: 'Ir a Stock',
    action: {type: 'nav', section: 'medicamentos'},
  },
  {
    id: 'alarmas-segundo-plano',
    number: '03',
    title: 'Alarmas y Segundo Plano',
    subtitle: 'Notificaciones agrupadas y música personalizada',
    icon: Bell,
    summary:
      'Configura las melodías y alertas desde Configuración → Alarma y música (o la barra superior en computadora) y confirma tus tomas desde la ventana emergente.',
    steps: [
      {
        title: 'Ventana emergente y notificaciones agrupadas',
        detail:
          'Al llegar la hora programada, aparece una ventana emergente sobre la pantalla de medicamentos preguntando si tomaste tu medicación, con opciones para confirmar cada una, confirmar todas o posponer (5, 10, 15 o 30 min). Si dos o más medicamentos tienen el mismo horario, aparecen juntos en la misma ventana y en la misma notificación.',
      },
      {
        title: 'Notificaciones y sonido en segundo plano',
        detail:
          'En Configuración → Alarma y música activa "Notificaciones y sonido en segundo plano" y concede el permiso del navegador. Así las alertas siguen usando el Service Worker, vibración, reproducción continua de audio y controles en la pantalla de bloqueo mientras la app esté abierta o minimizada. Al tocar la notificación se vuelve a abrir la pantalla de medicamentos.',
      },
      {
        title: 'Recuperación tras suspensión breve',
        detail:
          'Si el teléfono suspendió el navegador en el minuto exacto de la alarma y vuelve a activarse dentro de los siguientes 15 minutos, Pastillerito igualmente dispara el recordatorio pendiente.',
      },
      {
        title: 'Música general o por medicamento',
        detail:
          'Puedes elegir una melodía integrada o subir tu propio audio MP3/WAV/M4A desde Configuración → Alarma y música. También puedes asignar un tono distinto a cada medicamento desde "Editar medicamento → Música de alarma para este medicamento" y escucharlo con "Probar".',
      },
    ],
    tips: [
      'En aplicaciones web/PWA las alarmas locales suenan mientras la app permanezca abierta o minimizada en segundo plano; si el sistema la cierra por completo, debes volver a abrirla.',
      'Desde Configuración → Alarma y música tienes el botón "Probar alarma" para verificar la notificación y el sonido antes de necesitarlo.',
    ],
    actionLabel: 'Ir a Stock',
    action: {type: 'nav', section: 'medicamentos'},
  },
  {
    id: 'historia-clinica',
    number: '04',
    title: 'Historia Clínica y Adjuntos',
    subtitle: 'Consultas, estudios, filtros desplegables y visor integrado',
    icon: FileText,
    summary:
      'Centraliza consultas médicas, análisis de laboratorio, diagnósticos, recetas, vacunas y guardias junto con sus archivos PDF, imágenes o textos para consultarlos cuando los necesites.',
    steps: [
      {
        title: 'Crear una nueva entrada clínica',
        detail:
          'Pulsa "Nueva entrada clínica" (en modo celular aparece centrado y del mismo tamaño junto a "Exportar PDF") o "Nueva entrada" en la barra superior de computadora. Completa fecha, tipo de registro, título, especialidad, profesional, centro y resumen clínico.',
      },
      {
        title: 'Adjuntar estudios y guardar la ruta',
        detail:
          'Dentro de "Referencia de estudio / archivo adjunto", puedes anotar el código o protocolo del estudio y adjuntar uno o varios PDFs, imágenes o documentos de texto arrastrándolos o seleccionándolos desde tu dispositivo.',
      },
      {
        title: 'Ver, descargar o copiar la ruta de un archivo',
        detail:
          'Alterna entre "Entradas clínicas" y "Archivos adjuntos". Pulsa "Ver archivo" para abrir el visor integrado (con páginas y zoom para PDFs, zoom y rotación para imágenes, y lectura para textos), copiar la ruta o descargar el archivo.',
      },
      {
        title: 'Filtrar, buscar y exportar en PDF',
        detail:
          'Filtra por categoría (Todos, Estudios, Consultas, Recetas, Diagnósticos, Vacunas; en celular se abre como lista desplegable que se oculta al elegir) o busca por título, profesional, código o nombre de archivo. Pulsa "Exportar PDF" para generar un resumen documental.',
      },
    ],
    tips: [
      'Al adjuntar un único archivo con el título vacío, Pastillerito sugiere automáticamente un título limpio basado en el nombre del archivo.',
      'Todos los archivos adjuntos se conservan localmente en el dispositivo para poder abrirlos incluso sin internet.',
    ],
    actionLabel: 'Ir a Historia Clínica',
    action: {type: 'nav', section: 'historia'},
  },
  {
    id: 'tratamientos',
    number: '05',
    title: 'Tratamientos Médicos',
    subtitle: 'Esquemas terapéuticos vinculados al stock',
    icon: ClipboardList,
    summary:
      'Organiza tratamientos completos por diagnóstico o período, vinculando los medicamentos necesarios directamente desde tu inventario.',
    steps: [
      {
        title: 'Crear un tratamiento',
        detail:
          'En la sección "Tratamientos", pulsa "Nuevo tratamiento". Carga el nombre del esquema, condición o diagnóstico, profesional, fecha de inicio, fecha de fin estimado e instrucciones.',
      },
      {
        title: 'Vincular medicamentos del stock o crear uno nuevo',
        detail:
          'En "Vincular medicamentos del stock", elige cualquier medicamento ya cargado en el perfil o selecciona "+ Agregar medicamento nuevo al stock..." para cargarlo y vincularlo en el momento.',
      },
      {
        title: 'Gestionar medicamentos vinculados y estado',
        detail:
          'Puedes vincular varios medicamentos o quitar alguno con la "×". Desde el listado principal cambia el estado entre "Activo", "En pausa" o "Completado".',
      },
    ],
    tips: [
      'Los medicamentos creados desde "Nuevo tratamiento" quedan guardados automáticamente en la pestaña "Stock" para controlar sus lotes y tomas diarias.',
    ],
    actionLabel: 'Ir a Tratamientos',
    action: {type: 'nav', section: 'tratamientos'},
  },
  {
    id: 'almanaque',
    number: '06',
    title: 'Almanaque Médico',
    subtitle: 'Turnos, controles y alarmas anticipadas',
    icon: Calendar,
    summary:
      'Visualiza en un calendario mensual tus próximos turnos médicos, estudios programados, renovaciones de recetas y controles, junto con las entradas clínicas de cada fecha.',
    steps: [
      {
        title: 'Explorar días y navegar entre meses',
        detail:
          'Usa las flechas o el botón "Hoy" para moverte por el calendario. Cada casilla indica la cantidad de eventos agendados ("ev.") y entradas de historia clínica ("hc") registradas ese día.',
      },
      {
        title: 'Agendar un evento y su alarma anticipada',
        detail:
          'Selecciona un día y pulsa "Agendar evento" (o "Agregar" en "Agenda del día"). Indica título, fecha, hora, categoría, lugar y elige cuántos días antes debe sonar la alarma y qué melodía o audio reproducir.',
      },
      {
        title: 'Marcar realizados o eliminar',
        detail:
          'En la agenda del día seleccionado, toca el botón de verificación (✓) para marcar un turno como completado o el ícono de papelera para eliminarlo.',
      },
    ],
    tips: [
      'Las entradas de Historia Clínica se muestran automáticamente en su fecha correspondiente del almanaque.',
    ],
    actionLabel: 'Ir al Almanaque',
    action: {type: 'nav', section: 'almanaque'},
  },
  {
    id: 'calculadoras',
    number: '07',
    title: 'Calculadoras de Dosis y Stock',
    subtitle: 'Cobertura de stock, simulación y conversión de jarabes',
    icon: Calculator,
    summary:
      'Herramientas rápidas para verificar cuántos días alcanza tu stock guardado, simular la duración de un envase y convertir miligramos a mililitros en suspensiones orales.',
    steps: [
      {
        title: 'Días de medicación según tu stock guardado',
        detail:
          'Ingresa la cantidad de días a cubrir para ver el balance de todos tus medicamentos y actualizar o sumar unidades al stock con un clic.',
      },
      {
        title: 'Simulador individual de stock',
        detail:
          'Ingresa unidades disponibles, unidades por toma y tomas por día para obtener cuántos días dura un envase y su fecha aproximada de agotamiento.',
      },
      {
        title: 'Conversor jarabe (mg → mL)',
        detail:
          'Carga la dosis indicada en miligramos y la concentración del envase (por ejemplo, 250 mg cada 5 mL) para calcular los mililitros a administrar.',
      },
    ],
    tips: [
      'Las calculadoras son orientativas: confirma siempre cualquier dosis o cambio con tu médico o farmacéutico.',
    ],
    actionLabel: 'Ir a Calculadoras',
    action: {type: 'nav', section: 'calculadoras'},
  },
  {
    id: 'respaldo',
    number: '08',
    title: 'Respaldo JSON y Privacidad',
    subtitle: 'Copias de seguridad portables y restauración',
    icon: DatabaseBackup,
    summary:
      'Toda tu información médica permanece exclusivamente en tu navegador. Usa el respaldo JSON para guardar una copia completa o trasladar tus datos a otro dispositivo.',
    steps: [
      {
        title: 'Exportar una copia de seguridad completa',
        detail:
          'Abre "Respaldo JSON" desde Configuración (en celular) o la barra superior (en computadora). Mantén marcada la opción para incluir archivos clínicos adjuntos si deseas respaldar también PDFs, imágenes y textos, y pulsa "Exportar JSON".',
      },
      {
        title: 'Restaurar datos desde un respaldo',
        detail:
          'En la misma ventana, pulsa "Restaurar JSON" y elige un archivo ".json" exportado previamente por Pastillerito para recuperar perfiles, stock, tratamientos, almanaque, historia clínica y adjuntos.',
      },
    ],
    tips: [
      'Conviene exportar un respaldo JSON periódicamente y guardarlo en un lugar seguro.',
      'Si borras los datos del navegador o cambias de teléfono, el archivo JSON te permite recuperar toda la información.',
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
                  Prueba buscando palabras como "toma", "alarma", "segundo plano", "stock", "adjuntar" o "respaldo".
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
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] dark:border-slate-800">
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
