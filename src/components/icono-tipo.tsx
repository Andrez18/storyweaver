import {
  BookOpen,
  Feather,
  FileText,
  NotebookPen,
  PenLine,
  ScrollText,
  type LucideIcon,
} from "lucide-react";

const ICONOS_TIPO: Record<string, LucideIcon> = {
  BookOpen,
  Feather,
  FileText,
  NotebookPen,
  PenLine,
  ScrollText,
};

export function IconoTipo({ nombre, className }: { nombre: string; className?: string }) {
  const Icono = ICONOS_TIPO[nombre] ?? FileText;
  return <Icono className={className} aria-hidden />;
}
