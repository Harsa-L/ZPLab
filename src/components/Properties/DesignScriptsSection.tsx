import { useState } from "react";
import { designScriptEditorExample, designScriptProgramSchema } from "@zplab/core/types/DesignScript";
import type { LabelObject } from "@zplab/core/types/Group";
import { SectionCard } from "./SectionCard";
import { inputCls } from "./styles";

export function DesignScriptsSection({
  object,
  onChange,
}: {
  object: LabelObject;
  onChange: (scripts: LabelObject["scripts"] | undefined) => void;
}) {
  const [source, setSource] = useState(() =>
    object.scripts ? JSON.stringify(object.scripts, null, 2) : "",
  );
  const [error, setError] = useState<string | null>(null);

  const update = (nextSource: string) => {
    setSource(nextSource);
    if (nextSource.trim() === "") {
      setError(null);
      onChange(undefined);
      return;
    }
    let input: unknown;
    try {
      input = JSON.parse(nextSource);
    } catch {
      setError("Script JSON is incomplete or invalid.");
      return;
    }
    const parsed = designScriptProgramSchema.safeParse(input);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "The script program is invalid.");
      return;
    }
    setError(null);
    onChange(parsed.data.rules.length > 0 ? parsed.data : undefined);
  };

  return (
    <SectionCard id={`design-scripts-${object.id}`} title="Scripts">
      <p className="font-mono text-[10px] text-muted leading-relaxed">
        Row-aware JSON rules can update this object or its group descendants. They run in a bounded
        sandbox with no JavaScript, network, filesystem, clock, or printer access.
      </p>
      <p className="font-mono text-[10px] text-muted leading-relaxed">
        Use <code>data.field</code>, <code>vars.name</code>, <code>object.props.content</code>,
        <code>objects.id.props...</code>, and <code>label.widthMm</code> in expressions. Operators
        include comparisons, <code>if</code>, math, and string functions.
      </p>
      <label className="sr-only" htmlFor={`design-script-source-${object.id}`}>
        Script program JSON
      </label>
      <textarea
        id={`design-script-source-${object.id}`}
        aria-label="Script program JSON"
        className={`${inputCls} min-h-56 resize-y font-mono text-[10px] leading-relaxed`}
        spellCheck={false}
        value={source}
        placeholder={designScriptEditorExample}
        onChange={(event) => update(event.target.value)}
      />
      {error && <p role="alert" className="font-mono text-[10px] text-amber-400">{error}</p>}
      <p className="font-mono text-[10px] text-muted">
        Blank disables scripts. Rule changes are saved with the design template.
      </p>
    </SectionCard>
  );
}
