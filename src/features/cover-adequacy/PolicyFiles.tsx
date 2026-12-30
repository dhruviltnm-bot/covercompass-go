import { useState } from "react";
import { Alert } from "@/components/Alert";
import { FileDropzone } from "@/components/FileDropzone";
import { COVER_FILES } from "@/features/cover-adequacy/coverModel";

export interface PolicyFile {
  name: string;
  size_bytes: number;
}

/** The shared drop zone for policies: refuses other types (dropping ignores the picker's filter) and repeats. */
export function PolicyDrop({
  title,
  existing,
  disabled,
  onAdd,
}: {
  title: string;
  existing: PolicyFile[];
  disabled?: boolean;
  onAdd: (files: PolicyFile[]) => void;
}) {
  const [problem, setProblem] = useState<string | null>(null);
  const add = (files: File[]) => {
    const seen = new Set(existing.map((d) => `${d.name}:${d.size_bytes}`));
    const refused: string[] = [];
    const repeated: string[] = [];
    const fresh: PolicyFile[] = [];
    for (const f of files) {
      const key = `${f.name}:${f.size}`;
      if (!COVER_FILES.split(",").some((ext) => f.name.toLowerCase().endsWith(ext))) refused.push(f.name);
      else if (seen.has(key)) repeated.push(f.name);
      else {
        seen.add(key);
        fresh.push({ name: f.name, size_bytes: f.size });
      }
    }
    const problems = [
      refused.length && `We can't take this type of file: ${refused.join(", ")}.`,
      repeated.length && `Already added: ${repeated.join(", ")}.`,
    ].filter(Boolean);
    setProblem(problems.length ? problems.join(" ") : null);
    if (fresh.length) onAdd(fresh);
  };
  return (
    <div className="flex flex-col gap-3">
      <FileDropzone
        compact
        accept={COVER_FILES}
        disabled={disabled}
        title={title}
        hint="PDF, Word or Excel. Add as many as you like."
        onFilesSelected={add}
      />
      {problem && <Alert tone="warning">{problem}</Alert>}
    </div>
  );
}
