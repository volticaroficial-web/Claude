import { AlertCircle } from "lucide-react";

interface Props {
  error?: string;
}

export function FieldError({ error }: Props) {
  if (!error) return null;
  return (
    <div className="flex items-center gap-1 mt-1.5 animate-in slide-in-from-top-1">
      <AlertCircle className="w-3 h-3 text-red-400 shrink-0" />
      <p className="text-red-400 text-xs">{error}</p>
    </div>
  );
}
