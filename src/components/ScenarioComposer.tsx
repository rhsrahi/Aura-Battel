import {
  useEffect,
  useRef,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { AlertCircle, SendHorizontal, X } from "lucide-react";
import { MAX_SCENARIO_LENGTH } from "../types";

interface ScenarioComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  isJudging: boolean;
  cooldownRemaining: number;
  errorMessage: string | null;
  onDismissError: () => void;
}

export function ScenarioComposer({
  value,
  onChange,
  onSubmit,
  isJudging,
  cooldownRemaining,
  errorMessage,
  onDismissError,
}: ScenarioComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const trimmedLength = value.trim().length;
  const charCount = value.length;
  const isOverLimit = charCount > MAX_SCENARIO_LENGTH;
  const isCoolingDown = cooldownRemaining > 0;
  const canSend =
    trimmedLength > 0 && !isOverLimit && !isJudging && !isCoolingDown;

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 136)}px`;
  }, [value]);

  function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSend) return;
    onSubmit();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (canSend) onSubmit();
    }
  }

  const counterColor =
    charCount >= MAX_SCENARIO_LENGTH
      ? "text-[#FF5C39]"
      : charCount >= 245
        ? "text-[#FFD23F]"
        : "text-[#9BA0B8]";

  return (
    <div className="shrink-0 border-t border-white/10 bg-[#0C0C12]/95 px-4 py-3 backdrop-blur-md sm:px-6 sm:py-4">
      <div className="mx-auto w-full max-w-3xl">
        {errorMessage && (
          <div
            role="alert"
            className="mb-3 flex items-start justify-between gap-3 rounded-2xl border-2 border-[#FF5C39]/45 bg-[#FF5C39]/12 px-3.5 py-2.5 text-sm font-semibold text-[#FFB5A4]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5C39]"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={onDismissError}
              aria-label="Dismiss message"
              className="shrink-0 cursor-pointer rounded-full p-0.5 text-[#FFB5A4]/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <form
          onSubmit={handleFormSubmit}
          className="rounded-2xl border-2 border-white/12 bg-[#15161F] p-2.5 transition-colors focus-within:border-[#C6F81A] sm:p-3"
        >
          <label htmlFor="scenario-input" className="sr-only">
            Describe your scenario
          </label>
          <textarea
            ref={textareaRef}
            id="scenario-input"
            rows={1}
            maxLength={MAX_SCENARIO_LENGTH}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Drop your scenario for today's aura score..."
            aria-describedby="scenario-char-count"
            className="block max-h-[136px] min-h-[42px] w-full resize-none bg-transparent px-1.5 py-1 text-[15px] font-medium leading-relaxed text-[#F7F7FB] placeholder:text-[#636A82] focus:outline-none"
          />

          <div className="mt-2 flex items-center justify-between gap-3 border-t border-white/8 pt-2.5">
            <div className="flex items-center gap-2 text-xs text-[#9BA0B8]">
              <span
                id="scenario-char-count"
                className={`font-mono font-bold tabular-nums ${counterColor}`}
              >
                {charCount} / {MAX_SCENARIO_LENGTH}
              </span>
              <span className="hidden sm:inline" aria-hidden="true">
                •
              </span>
              <span className="hidden sm:inline">Enter to send</span>
            </div>

            <button
              type="submit"
              disabled={!canSend}
              className={`flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-extrabold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6F81A]/60 ${
                canSend
                  ? "cursor-pointer bg-[#C6F81A] text-[#0C0C12] hover:bg-[#D5FF3E] active:scale-[0.98]"
                  : "cursor-not-allowed bg-[#1E202C] text-[#7E849C]"
              }`}
            >
              {isJudging ? (
                <span>Judging...</span>
              ) : isCoolingDown ? (
                <span className="font-mono tabular-nums">
                  Wait {cooldownRemaining}s
                </span>
              ) : (
                <>
                  <span>Send</span>
                  <SendHorizontal
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
