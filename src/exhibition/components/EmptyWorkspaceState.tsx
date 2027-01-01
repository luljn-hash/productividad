import { FileSpreadsheet, LayoutTemplate, Plus } from 'lucide-react';

interface EmptyWorkspaceStateProps {
  onCreateTask: () => void;
  onLoadTemplate: () => void;
  onGoToSheets: () => void;
  title?: string;
  description?: string;
}

export function EmptyWorkspaceState({
  onCreateTask,
  onLoadTemplate,
  onGoToSheets,
  title = 'Tu cuaderno está listo para comenzar',
  description = 'Puedes empezar desde cero creando tu primera fase u objetivo, vincular una hoja existente de Google Sheets o cargar una estructura curatorial de ejemplo para adaptarla a tu exposición.',
}: EmptyWorkspaceStateProps) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center rounded-lg border border-[#E4E4E0] bg-white px-8 py-14 text-center dark:border-[#282B30] dark:bg-[#17191C]">
      <h2 className="font-serif text-2xl font-semibold text-[#141413] dark:text-[#F0F0EC]">{title}</h2>
      <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#62625C] dark:text-[#A1A19A]">{description}</p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onCreateTask}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-md bg-[#1D3E78] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#16305E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D3E78]"
        >
          <Plus className="h-4 w-4" />
          <span>Crear primera tarea</span>
        </button>

        <button
          type="button"
          onClick={onLoadTemplate}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-md border border-[#E4E4E0] bg-white px-4 py-2.5 text-sm font-medium text-[#141413] transition-colors hover:bg-[#F5F5F3] focus-visible:outline-2 focus-visible:outline-[#1D3E78] dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC] dark:hover:bg-[#22252B]"
        >
          <LayoutTemplate className="h-4 w-4 text-[#1D3E78] dark:text-[#7CA2E8]" />
          <span>Cargar plantilla curatorial</span>
        </button>

        <button
          type="button"
          onClick={onGoToSheets}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-md border border-[#E4E4E0] bg-white px-4 py-2.5 text-sm font-medium text-[#141413] transition-colors hover:bg-[#F5F5F3] focus-visible:outline-2 focus-visible:outline-[#1D3E78] dark:border-[#30343B] dark:bg-[#111317] dark:text-[#F0F0EC] dark:hover:bg-[#22252B]"
        >
          <FileSpreadsheet className="h-4 w-4 text-[#165B3F] dark:text-[#5BC296]" />
          <span>Conectar Google Sheets</span>
        </button>
      </div>
    </div>
  );
}
