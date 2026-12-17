import { pickImages } from "../../lib/images";
import { whisperError } from "../../lib/errors";
import { toStudioError } from "../../lib/engine/http";
import { forwardRef, useImperativeHandle, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { CircleMinus, ImagePlus, X } from "lucide-react";
import { staticFamily, familyShortLabel } from "../../shared/families";
import { useEngineStore } from "../../stores/engine";
import { sizeMultiple, useGenerateStore } from "../../stores/generate";
import { useQueueStore } from "../../stores/queue";
import { engineHttp } from "../../lib/engine/http";
import { enqueueOrSubmit, cancelActiveJob } from "../../lib/engine/jobs";
import {
  CapsuleRow,
  CapsuleShell,
  PromptField,
  SeedPill,
  Spacer,
  usePrimaryGate,
  type PromptFieldHandle,
} from "../../components/capsule/PromptCapsule";
import { AspectPill, SegmentRow, SettingsButton } from "../../components/capsule/pills";
import { Pill } from "../../components/ui/Pill";
import { IconButton } from "../../components/ui/IconButton";
import { ListPlus, PrimaryButton, StopButton } from "../../components/ui/PrimaryButton";

export interface GenerateCapsuleHandle {
  run(): void;
  focus(): void;
  toggleNegative(): void;
}

export const GenerateCapsule = forwardRef<GenerateCapsuleHandle, { hidden: boolean }>(function GenerateCapsule({ hidden }, ref) {
  // Only the fields this capsule renders: gallery/result churn doesn't re-render it.
  const g = useGenerateStore(
    useShallow((s) => ({
      reference: s.reference,
      prompt: s.prompt,
      negative: s.negative,
      negativeOpen: s.negativeOpen,
      model: s.model,
      width: s.width,
      height: s.height,
      aspect: s.aspect,
      ratioLocked: s.ratioLocked,
      seed: s.seed,
      seedLocked: s.seedLocked,
      steps: s.steps,
      cfg: s.cfg,
      sampler: s.sampler,
      scheduler: s.scheduler,
      batch: s.batch,
      patch: s.patch,
      setSize: s.setSize,
    })),
  );
  const models = useEngineStore((s) => s.models);
  const promptRef = useRef<PromptFieldHandle>(null);
  const negRef = useRef<PromptFieldHandle>(null);
  const gate = usePrimaryGate("generate", g.prompt.trim().length > 0, "Describe an image");
  const queueLen = useQueueStore((s) => s.items.length);

  const fam = models?.find((m) => m.id === g.model);
  const defaults = fam?.defaults ?? staticFamily(g.model).defaults!;
  const mult = sizeMultiple(g.model);

  const run = () => {
    const s = useGenerateStore.getState();
    const prompt = s.prompt.trim();
    if (!prompt || gate.disabled) return;
    const req = {
      prompt,
      negativePrompt: s.negative.trim(),
      model: s.model,
      width: s.width,
      height: s.height,
      seed: s.seedLocked ? s.seed : -1,
      steps: s.steps,
      cfg: s.cfg,
      sampler: s.sampler,
      scheduler: s.scheduler,
      batchSize: s.batch,
    };
    void enqueueOrSubmit({
      owner: "generate",
      mode: s.reference ? "img2img" : "t2i",
      label: prompt,
      modelLabel: familyShortLabel(s.model),
      meta: `${s.width}×${s.height}${s.batch > 1 ? ` · ×${s.batch}` : ""}`,
      previewUrl: null,
      execute: async () => {
        const ref = s.reference;
        const path = ref?.path ?? (ref?.blob ? (await engineHttp.uploadFile(ref.blob, ref.name)).path : undefined);
        return engineHttp.t2i({ ...req, imagePath: path });
      },
    });
  };

  const toggleNegative = () => {
    const open = !useGenerateStore.getState().negativeOpen;
    g.patch({ negativeOpen: open });
    if (open) requestAnimationFrame(() => negRef.current?.focus());
  };

  useImperativeHandle(ref, () => ({
    run: () => run(),
    focus: () => promptRef.current?.focus(),
    toggleNegative,
  }));

  const bottom = 16; // stage ends at the filmstrip, so this is filmstrip-h + 16 in the content column
  return (
    <CapsuleShell ws="generate" bottom={bottom} hidden={hidden}>
      {g.reference && (
        <div className="flex items-center gap-2 border-b border-hairline pb-2">
          <img src={g.reference.url} alt="Reference" className="h-10 w-10 rounded object-cover" />
          <span className="t-caption min-w-0 flex-1 truncate">{g.reference.name}</span>
          <IconButton icon={X} label="Remove reference image" onClick={() => useGenerateStore.getState().setReference(null)} />
        </div>
      )}
      <PromptField
        ref={promptRef}
        ariaLabel="Prompt"
        value={g.prompt}
        onChange={(v) => g.patch({ prompt: v })}
        placeholder={g.reference ? "Describe what to generate from this reference" : "Describe an image"}
        trailing={
          <IconButton
            icon={CircleMinus}
            label="Exclude"
            shortcut="Ctrl+Shift+N"
            pressed={g.negativeOpen}
            tone={g.negative.trim() ? "accent" : "default"}
            size={28}
            onClick={toggleNegative}
          />
        }
      />
      {g.negativeOpen && (
        <div className="anim-enter flex flex-col border-t border-hairline pt-2">
          <PromptField
            ref={negRef}
            ariaLabel="Exclude"
            variant="body"
            maxLines={3}
            value={g.negative}
            onChange={(v) => g.patch({ negative: v })}
            placeholder="Leave out…"
            trailing={g.cfg <= 1 ? <span className="t-caption shrink-0 self-center pr-1 text-ink-3">Applies when CFG is above 1</span> : undefined}
          />
        </div>
      )}
      <CapsuleRow>
        <Pill icon={ImagePlus} aria-label={g.reference ? "Replace reference image" : "Add reference image"}
          onClick={async () => {
            try {
              const [image] = await pickImages();
              if (image) useGenerateStore.getState().setReference(image);
            } catch (e) { whisperError(toStudioError(e)); }
          }}>{g.reference ? "Replace image" : "Add image"}</Pill>
        <AspectPill
          width={g.width}
          height={g.height}
          aspect={g.aspect}
          multiple={mult}
          ratioLocked={g.ratioLocked}
          onSize={(w, h, a) => g.setSize(w, h, a)}
          onRatioLocked={(v) => g.patch({ ratioLocked: v })}
        />
        <SeedPill seed={g.seed} locked={g.seedLocked} onSeed={(s) => g.patch({ seed: s })} onLock={(l) => g.patch({ seedLocked: l })} />
        <SettingsButton
          value={{ steps: g.steps, cfg: g.cfg, sampler: g.sampler, scheduler: g.scheduler }}
          defaults={defaults}
          samplers={fam?.samplers}
          schedulers={fam?.schedulers}
          onChange={(p) => g.patch(p)}
          onReset={() => g.patch({ steps: defaults.steps, cfg: defaults.cfg, sampler: defaults.sampler, scheduler: defaults.scheduler, batch: 1 })}
          extraDiffers={g.batch !== 1}
          extra={<SegmentRow label="BATCH" value={g.batch} options={[1, 2, 3, 4] as const} onChange={(b) => g.patch({ batch: b })} />}
        />
        <Spacer />
        {gate.running && <StopButton progress={gate.progress} onStop={() => void cancelActiveJob()} />}
        <PrimaryButton
          running={false}
          progress={0}
          disabled={gate.disabled}
          pending={gate.pending}
          disabledReason={gate.reason}
          label={gate.busyAny || queueLen > 0 ? "Queue" : "Generate"}
          icon={gate.busyAny || queueLen > 0 ? ListPlus : undefined}
          shortcut="Ctrl+Enter"
          onRun={run}
          onStop={() => void cancelActiveJob()}
        />
      </CapsuleRow>
    </CapsuleShell>
  );
});

