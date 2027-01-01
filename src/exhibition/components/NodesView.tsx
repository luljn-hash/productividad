import { useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Route,
  RotateCcw,
  Plus,
  LayoutGrid,
  X,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { EffectiveTaskDates, ProjectTrack, TaskItem } from '../types';
import { formatDateShort } from '../dates';
import {
  computeCriticalPath,
  computeNodeLayout,
  scoreQuickResolution,
  wouldCreateCycle,
} from '../schedule';

interface NodesViewProps {
  tasks: TaskItem[];
  effectiveDatesMap: Record<string, EffectiveTaskDates>;
  quickOnly: boolean;
  trackFilter: ProjectTrack | 'all';
  darkMode: boolean;
  nodePositions: Record<string, { x: number; y: number }>;
  onMoveNode: (taskId: string, x: number, y: number) => void;
  onResetPositions: () => void;
  onSelectTask: (task: TaskItem) => void;
  onDeleteTask: (task: TaskItem) => void;
  onAddDependency: (sourceId: string, targetId: string) => void;
  onRemoveDependency: (sourceId: string, targetId: string) => void;
  onCreateTask: () => void;
}

const TRACK_ACCENT: Record<ProjectTrack, string> = {
  'Producción artística': '#1D3E78',
  'Programa educativo': '#165B3F',
  'Curaduría y espacio': '#52524C',
  Investigación: '#695291',
  'Difusión y catálogo': '#B56B0A',
};

const STATUS_LABEL: Record<TaskItem['status'], string> = {
  pendiente: 'Pendiente',
  en_curso: 'En curso',
  bloqueada: 'En pausa',
  completada: 'Completada',
};

const NODE_W = 248;
const NODE_H = 104;

export function NodesView({
  tasks,
  effectiveDatesMap,
  quickOnly,
  trackFilter,
  darkMode,
  nodePositions,
  onMoveNode,
  onResetPositions,
  onSelectTask,
  onDeleteTask,
  onAddDependency,
  onRemoveDependency,
  onCreateTask,
}: NodesViewProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.8);
  const [showCritical, setShowCritical] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<'ok' | 'err'>('ok');

  // Selected / hovered edge for one-click deletion
  const [hoveredEdge, setHoveredEdge] = useState<string | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<{ from: string; to: string } | null>(null);

  // Dragging node state
  const [dragNode, setDragNode] = useState<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    curX: number;
    curY: number;
    moved: boolean;
  } | null>(null);

  // Dragging connection edge from a node's output handle
  const [dragEdge, setDragEdge] = useState<{
    fromId: string;
    x: number;
    y: number;
  } | null>(null);

  // Panning canvas background
  const [panState, setPanState] = useState<{
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);

  const filteredTasks = useMemo(() => {
    if (trackFilter === 'all') return tasks;
    return tasks.filter((t) => t.track === trackFilter);
  }, [tasks, trackFilter]);

  const baseLayout = useMemo(() => computeNodeLayout(filteredTasks), [filteredTasks]);
  const criticalPath = useMemo(() => computeCriticalPath(filteredTasks), [filteredTasks]);

  // Combine auto-layout positions with user-dragged overrides + active drag delta
  const resolvedPositions = useMemo(() => {
    const map: Record<string, { x: number; y: number; width: number; height: number }> = {};
    let maxX = baseLayout.canvasWidth;
    let maxY = baseLayout.canvasHeight;

    for (const task of filteredTasks) {
      const auto = baseLayout.positions[task.id] || {
        x: 60,
        y: 60,
        width: NODE_W,
        height: NODE_H,
      };
      const override = nodePositions[task.id];
      const active = dragNode?.id === task.id;
      const x = active ? dragNode.curX : override ? override.x : auto.x;
      const y = active ? dragNode.curY : override ? override.y : auto.y;
      map[task.id] = { x, y, width: NODE_W, height: NODE_H };
      maxX = Math.max(maxX, x + NODE_W + 120);
      maxY = Math.max(maxY, y + NODE_H + 120);
    }

    return { map, width: maxX, height: maxY };
  }, [filteredTasks, baseLayout, nodePositions, dragNode]);

  const edges = useMemo(() => {
    const list: Array<{ from: string; to: string; key: string; isCritical: boolean }> = [];
    for (const task of filteredTasks) {
      for (const depId of task.dependsOn) {
        if (resolvedPositions.map[depId] && resolvedPositions.map[task.id]) {
          list.push({
            from: depId,
            to: task.id,
            key: `${depId}->${task.id}`,
            isCritical: criticalPath.has(depId) && criticalPath.has(task.id),
          });
        }
      }
    }
    return list;
  }, [filteredTasks, resolvedPositions.map, criticalPath]);

  const flashNotice = (msg: string, tone: 'ok' | 'err' = 'ok') => {
    setNotice(msg);
    setNoticeTone(tone);
  };

  const clientToCanvas = (clientX: number, clientY: number) => {
    const el = viewportRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    return {
      x: (clientX - rect.left + el.scrollLeft) / scale,
      y: (clientY - rect.top + el.scrollTop) / scale,
    };
  };

  // Pointer handlers on canvas viewport
  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    if (e.target !== e.currentTarget && (e.target as HTMLElement).dataset.canvasBg !== 'true') {
      return;
    }
    setSelectedEdge(null);
    const el = viewportRef.current;
    if (!el) return;
    setPanState({
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
    });
  };

  const handleCanvasPointerMove = (e: React.PointerEvent) => {
    if (dragNode) {
      const dx = (e.clientX - dragNode.startClientX) / scale;
      const dy = (e.clientY - dragNode.startClientY) / scale;
      const moved = dragNode.moved || Math.abs(dx) > 3 || Math.abs(dy) > 3;
      setDragNode({
        ...dragNode,
        curX: Math.max(16, Math.round(dragNode.origX + dx)),
        curY: Math.max(16, Math.round(dragNode.origY + dy)),
        moved,
      });
      return;
    }

    if (dragEdge) {
      const pt = clientToCanvas(e.clientX, e.clientY);
      setDragEdge({ ...dragEdge, x: pt.x, y: pt.y });
      return;
    }

    if (panState && viewportRef.current) {
      viewportRef.current.scrollLeft = panState.scrollLeft - (e.clientX - panState.startX);
      viewportRef.current.scrollTop = panState.scrollTop - (e.clientY - panState.startY);
    }
  };

  const handleCanvasPointerUp = () => {
    if (dragNode) {
      if (dragNode.moved) {
        onMoveNode(dragNode.id, dragNode.curX, dragNode.curY);
      }
      setDragNode(null);
    }
    if (dragEdge) {
      setDragEdge(null);
    }
    if (panState) {
      setPanState(null);
    }
  };

  const handleNodePointerDown = (e: React.PointerEvent, task: TaskItem) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.stopPropagation();
    const pos = resolvedPositions.map[task.id];
    setSelectedEdge(null);
    setDragNode({
      id: task.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      curX: pos.x,
      curY: pos.y,
      moved: false,
    });
  };

  const handleStartEdgeDrag = (e: React.PointerEvent, sourceId: string) => {
    e.stopPropagation();
    e.preventDefault();
    const pt = clientToCanvas(e.clientX, e.clientY);
    setSelectedEdge(null);
    setDragEdge({ fromId: sourceId, x: pt.x, y: pt.y });
  };

  const handleDropEdgeOnNode = (e: React.PointerEvent, targetId: string) => {
    if (!dragEdge) return;
    e.stopPropagation();
    const sourceId = dragEdge.fromId;
    setDragEdge(null);

    if (sourceId === targetId) return;
    if (wouldCreateCycle(tasks, sourceId, targetId)) {
      flashNotice('No se puede conectar: crearía un ciclo circular.', 'err');
      return;
    }
    const targetTask = tasks.find((t) => t.id === targetId);
    if (targetTask?.dependsOn.includes(sourceId)) {
      flashNotice('Esa conexión ya existe.', 'ok');
      return;
    }
    onAddDependency(sourceId, targetId);
    flashNotice('Conexión creada.', 'ok');
  };

  const handleDeleteEdge = (fromId: string, toId: string) => {
    onRemoveDependency(fromId, toId);
    setSelectedEdge(null);
    setHoveredEdge(null);
    flashNotice('Conexión eliminada.', 'ok');
  };

  const hasCustomPositions = Object.keys(nodePositions).length > 0;
  const edgeDefaultStroke = darkMode ? '#515763' : '#BDBDB5';
  const edgeCritStroke = darkMode ? '#7CA2E8' : '#1D3E78';
  const edgeHoverStroke = darkMode ? '#E47777' : '#9E2A2B';

  return (
    <section className="rounded-lg border border-[#E4E4E0] bg-white dark:border-[#282B30] dark:bg-[#17191C]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4E0] px-5 py-3.5 dark:border-[#282B30]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#62625C] dark:text-[#A1A19A]">
          <span className="font-medium text-[#141413] dark:text-[#F0F0EC]">
            Mapa interactivo de nodos
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{filteredTasks.length} nodos</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{edges.length} conexiones</span>
          {dragEdge && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#1D3E78] dark:text-[#7CA2E8]">
                Suelta sobre otro nodo para conectar
              </span>
            </>
          )}
          {notice && !dragEdge && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={
                  noticeTone === 'err'
                    ? 'font-medium text-[#9E2A2B] dark:text-[#E47777]'
                    : 'font-medium text-[#165B3F] dark:text-[#5BC296]'
                }
              >
                {notice}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCreateTask}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#E4E4E0] bg-white px-2.5 py-1 text-xs font-medium text-[#141413] transition-colors hover:bg-[#F5F5F3] dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC] dark:hover:bg-[#22252B]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nuevo nodo</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCritical((v) => !v)}
            aria-pressed={showCritical}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
              showCritical
                ? 'border-[#1D3E78] bg-[#EEF2F8] text-[#1D3E78] dark:border-[#7CA2E8] dark:bg-[#1D2D48] dark:text-[#9FC0F5]'
                : 'border-[#E4E4E0] bg-white text-[#464642] hover:bg-[#F5F5F3] dark:border-[#30343B] dark:bg-[#111317] dark:text-[#C5C5BE] dark:hover:bg-[#22252B]'
            }`}
          >
            <Route className="h-3.5 w-3.5" />
            <span>Ruta crítica</span>
          </button>

          {hasCustomPositions && (
            <button
              type="button"
              onClick={() => {
                onResetPositions();
                flashNotice('Nodos reordenados automáticamente.');
              }}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#E4E4E0] bg-white px-2.5 py-1 text-xs font-medium text-[#464642] hover:bg-[#F5F5F3] dark:border-[#30343B] dark:bg-[#111317] dark:text-[#C5C5BE] dark:hover:bg-[#22252B]"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Auto-ordenar</span>
            </button>
          )}

          {selectedEdge && (
            <button
              type="button"
              onClick={() => handleDeleteEdge(selectedEdge.from, selectedEdge.to)}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#9E2A2B]/40 bg-[#FAEEEE] px-2.5 py-1 text-xs font-medium text-[#9E2A2B] hover:bg-[#9E2A2B] hover:text-white dark:border-[#E47777]/50 dark:bg-[#3A2022] dark:text-[#F09A9A]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Eliminar conexión</span>
            </button>
          )}

          <div className="flex items-center overflow-hidden rounded-md border border-[#E4E4E0] dark:border-[#30343B]">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(0.45, Number((s - 0.1).toFixed(2))))}
              aria-label="Alejar mapa de nodos"
              className="p-1.5 text-[#464642] hover:bg-[#F5F5F3] dark:text-[#C5C5BE] dark:hover:bg-[#22252B]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="border-x border-[#E4E4E0] px-2 font-mono text-[11px] text-[#464642] tabular-nums dark:border-[#30343B] dark:text-[#C5C5BE]">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(1.5, Number((s + 0.1).toFixed(2))))}
              aria-label="Acercar mapa de nodos"
              className="p-1.5 text-[#464642] hover:bg-[#F5F5F3] dark:text-[#C5C5BE] dark:hover:bg-[#22252B]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setScale(0.8)}
              aria-label="Restablecer zoom"
              className="border-l border-[#E4E4E0] p-1.5 text-[#464642] hover:bg-[#F5F5F3] dark:border-[#30343B] dark:text-[#C5C5BE] dark:hover:bg-[#22252B]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {filteredTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <p className="text-sm font-medium text-[#141413] dark:text-[#F0F0EC]">
            Aún no hay nodos para mostrar.
          </p>
          <button
            type="button"
            onClick={onCreateTask}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#1D3E78] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#16305E]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Crear tarea</span>
          </button>
        </div>
      ) : (
        <div
          ref={viewportRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerLeave={handleCanvasPointerUp}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              setScale((s) =>
                Math.min(1.5, Math.max(0.45, Number((s + (e.deltaY < 0 ? 0.08 : -0.08)).toFixed(2))))
              );
            }
          }}
          className={`studio-scroll relative h-[580px] overflow-auto bg-[#FAFAFA] select-none dark:bg-[#111317] ${
            panState ? 'cursor-grabbing' : dragEdge ? 'cursor-crosshair' : 'cursor-grab'
          }`}
          data-canvas-bg="true"
        >
          <div
            style={{
              width: resolvedPositions.width * scale,
              height: resolvedPositions.height * scale,
            }}
            className="relative"
            data-canvas-bg="true"
          >
            <div
              style={{
                width: resolvedPositions.width,
                height: resolvedPositions.height,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
                backgroundImage: darkMode
                  ? 'radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)'
                  : 'radial-gradient(rgba(20,20,19,0.09) 1px, transparent 1px)',
                backgroundSize: '24px 24px',
              }}
              className="relative"
              data-canvas-bg="true"
            >
              {/* Interactive SVG edges */}
              <svg
                width={resolvedPositions.width}
                height={resolvedPositions.height}
                className="absolute inset-0"
                data-canvas-bg="true"
              >
                <defs>
                  <marker
                    id="arrow-default"
                    markerWidth="8"
                    markerHeight="8"
                    refX="7"
                    refY="4"
                    orient="auto"
                  >
                    <path d="M0,1 L7,4 L0,7 Z" fill={edgeDefaultStroke} />
                  </marker>
                  <marker
                    id="arrow-critical"
                    markerWidth="8"
                    markerHeight="8"
                    refX="7"
                    refY="4"
                    orient="auto"
                  >
                    <path d="M0,1 L7,4 L0,7 Z" fill={edgeCritStroke} />
                  </marker>
                  <marker
                    id="arrow-hover"
                    markerWidth="8"
                    markerHeight="8"
                    refX="7"
                    refY="4"
                    orient="auto"
                  >
                    <path d="M0,1 L7,4 L0,7 Z" fill={edgeHoverStroke} />
                  </marker>
                </defs>

                {edges.map((edge) => {
                  const p1 = resolvedPositions.map[edge.from];
                  const p2 = resolvedPositions.map[edge.to];
                  const x1 = p1.x + p1.width;
                  const y1 = p1.y + p1.height / 2;
                  const x2 = p2.x;
                  const y2 = p2.y + p2.height / 2;
                  const dx = Math.max(40, Math.abs(x2 - x1) * 0.45);
                  const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
                  const midX = (x1 + x2) / 2;
                  const midY = (y1 + y2) / 2;
                  const isHovered = hoveredEdge === edge.key;
                  const isSelected =
                    selectedEdge?.from === edge.from && selectedEdge?.to === edge.to;
                  const activeEdge = isHovered || isSelected;
                  const highlight = showCritical && edge.isCritical;

                  return (
                    <g
                      key={edge.key}
                      onMouseEnter={() => setHoveredEdge(edge.key)}
                      onMouseLeave={() => setHoveredEdge((h) => (h === edge.key ? null : h))}
                    >
                      {/* Invisible wide hit path for effortless mouse clicking */}
                      <path
                        d={d}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={18}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEdge({ from: edge.from, to: edge.to });
                        }}
                      />
                      <path
                        d={d}
                        fill="none"
                        stroke={
                          activeEdge
                            ? edgeHoverStroke
                            : highlight
                            ? edgeCritStroke
                            : edgeDefaultStroke
                        }
                        strokeWidth={activeEdge ? 2.6 : highlight ? 2.2 : 1.5}
                        strokeOpacity={quickOnly && !activeEdge ? 0.35 : 0.92}
                        markerEnd={
                          activeEdge
                            ? 'url(#arrow-hover)'
                            : highlight
                            ? 'url(#arrow-critical)'
                            : 'url(#arrow-default)'
                        }
                        className="pointer-events-none transition-colors"
                      />

                      {activeEdge && (
                        <g
                          transform={`translate(${midX}, ${midY})`}
                          className="cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteEdge(edge.from, edge.to);
                          }}
                          role="button"
                          aria-label="Eliminar conexión"
                        >
                          <circle
                            r="11"
                            fill={darkMode ? '#2A1819' : '#FFFFFF'}
                            stroke={edgeHoverStroke}
                            strokeWidth="1.5"
                          />
                          <line x1="-4" y1="-4" x2="4" y2="4" stroke={edgeHoverStroke} strokeWidth="1.8" />
                          <line x1="4" y1="-4" x2="-4" y2="4" stroke={edgeHoverStroke} strokeWidth="1.8" />
                        </g>
                      )}
                    </g>
                  );
                })}

                {/* Live dragging preview edge */}
                {dragEdge && resolvedPositions.map[dragEdge.fromId] && (() => {
                  const p = resolvedPositions.map[dragEdge.fromId];
                  const x1 = p.x + p.width;
                  const y1 = p.y + p.height / 2;
                  const dx = Math.max(40, Math.abs(dragEdge.x - x1) * 0.45);
                  const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${dragEdge.x - dx} ${dragEdge.y}, ${dragEdge.x} ${dragEdge.y}`;
                  return (
                    <path
                      d={d}
                      fill="none"
                      stroke={edgeCritStroke}
                      strokeWidth={2.2}
                      strokeDasharray="6 4"
                      markerEnd="url(#arrow-critical)"
                      className="pointer-events-none"
                    />
                  );
                })()}
              </svg>

              {/* Draggable node cards with input/output ports */}
              {filteredTasks.map((task) => {
                const pos = resolvedPositions.map[task.id];
                const eff = effectiveDatesMap[task.id];
                const quickInfo = scoreQuickResolution(task, tasks);
                const isCrit = showCritical && criticalPath.has(task.id);
                const dimmed = quickOnly && !quickInfo.isQuickCandidate;
                const isDragging = dragNode?.id === task.id;
                const isEdgeTarget = Boolean(dragEdge && dragEdge.fromId !== task.id);

                return (
                  <div
                    key={task.id}
                    onPointerDown={(e) => handleNodePointerDown(e, task)}
                    onPointerUp={(e) => handleDropEdgeOnNode(e, task.id)}
                    style={{
                      left: pos.x,
                      top: pos.y,
                      width: pos.width,
                      height: pos.height,
                    }}
                    className={`group absolute flex flex-col justify-between rounded-md border bg-white p-3 transition-shadow dark:bg-[#1A1D22] ${
                      dimmed ? 'opacity-35' : 'opacity-100'
                    } ${
                      isDragging
                        ? 'z-30 cursor-grabbing border-[#1D3E78] shadow-xl dark:border-[#7CA2E8]'
                        : isEdgeTarget
                        ? 'cursor-crosshair border-[#1D3E78]/60 hover:ring-2 hover:ring-[#1D3E78]/40 dark:border-[#7CA2E8]/60'
                        : isCrit
                        ? 'cursor-move border-[#1D3E78]/70 shadow-sm dark:border-[#7CA2E8]/70'
                        : 'cursor-move border-[#E4E4E0] hover:shadow-md dark:border-[#2E323A]'
                    }`}
                  >
                    {/* Left Input Port (drop target for incoming dependency) */}
                    <span
                      onPointerUp={(e) => handleDropEdgeOnNode(e, task.id)}
                      title="Soltar aquí para conectar como requisito"
                      className={`absolute top-1/2 -left-[7px] h-3.5 w-3.5 -translate-y-1/2 rounded-full border-2 bg-white transition-transform dark:bg-[#17191C] ${
                        isEdgeTarget
                          ? 'scale-125 border-[#1D3E78] dark:border-[#7CA2E8]'
                          : 'border-[#BDBDB5] group-hover:border-[#1D3E78] dark:border-[#515763] dark:group-hover:border-[#7CA2E8]'
                      }`}
                    />

                    {/* Right Output Port (drag to create a new connection!) */}
                    <button
                      type="button"
                      onPointerDown={(e) => handleStartEdgeDrag(e, task.id)}
                      aria-label={`Arrastrar conexión desde "${task.title}"`}
                      title="Arrastra hacia otro nodo para crear dependencia"
                      className="absolute top-1/2 -right-[8px] h-4 w-4 -translate-y-1/2 cursor-crosshair rounded-full border-2 border-[#1D3E78] bg-white transition-transform hover:scale-125 dark:border-[#7CA2E8] dark:bg-[#17191C]"
                    />

                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#62625C] dark:text-[#96968E]">
                          <span
                            className="h-2 w-2 shrink-0 rounded-[2px]"
                            style={{ backgroundColor: TRACK_ACCENT[task.track] }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{task.track}</span>
                          <span aria-hidden="true">·</span>
                          <span>{task.level}</span>
                        </div>
                        <p
                          className={`mt-1 line-clamp-2 text-xs leading-snug font-semibold text-[#141413] dark:text-[#F0F0EC] ${
                            task.status === 'completada' ? 'line-through opacity-60' : ''
                          }`}
                        >
                          {task.title}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-0.5 opacity-80 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTask(task);
                          }}
                          aria-label={`Editar "${task.title}"`}
                          title="Editar detalles"
                          className="rounded p-1 text-[#62625C] hover:bg-[#F5F5F3] hover:text-[#1D3E78] dark:text-[#96968E] dark:hover:bg-[#272B33] dark:hover:text-[#7CA2E8]"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteTask(task);
                          }}
                          aria-label={`Eliminar "${task.title}"`}
                          title="Eliminar nodo"
                          className="rounded p-1 text-[#62625C] hover:bg-[#FAEEEE] hover:text-[#9E2A2B] dark:text-[#96968E] dark:hover:bg-[#3A2022] dark:hover:text-[#E47777]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#E4E4E0]/70 pt-1.5 font-mono text-[10px] text-[#62625C] tabular-nums dark:border-[#2E323A] dark:text-[#96968E]">
                      <span>
                        {formatDateShort(eff?.effectiveStart || task.startDate)}–
                        {formatDateShort(eff?.effectiveEnd || task.endDate)}
                      </span>
                      <span
                        className={
                          task.status === 'completada'
                            ? 'font-sans font-medium text-[#165B3F] dark:text-[#5BC296]'
                            : eff?.isOverdue
                            ? 'font-sans font-medium text-[#9E2A2B] dark:text-[#E47777]'
                            : 'font-sans'
                        }
                      >
                        {STATUS_LABEL[task.status]}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4E0] px-5 py-2.5 text-xs text-[#62625C] dark:border-[#282B30] dark:text-[#96968E]">
        <span>
          Arrastra un nodo para moverlo · Arrastra desde su punto derecho hacia otro nodo para conectar · Pasa el cursor o haz clic en una línea y pulsa × para eliminar la conexión.
        </span>
        {quickOnly && (
          <span className="font-medium text-[#165B3F] dark:text-[#5BC296]">
            Resaltando tareas de resolución rápida.
          </span>
        )}
      </div>
    </section>
  );
}
