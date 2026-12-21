"use client";

import { Check, ChevronDown } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

export interface NewsprintSelectOption {
  value: string;
  label: string;
  /** Optional right-aligned tabular metadata (e.g. item count). */
  meta?: string;
}

interface NewsprintSelectProps {
  id: string;
  labelId: string;
  value: string;
  options: readonly NewsprintSelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}

/**
 * Editorial broadsheet dropdown replacing native `<select>` menus:
 * zero border radius, 1px ink border, 4px hard offset shadow, high-contrast
 * active row, and full keyboard/listbox accessibility.
 */
export function NewsprintSelect({
  id,
  labelId,
  value,
  options,
  onChange,
  disabled = false,
}: NewsprintSelectProps) {
  const listboxId = useId();
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typeaheadRef = useRef<{ buffer: string; timer: number | null }>({
    buffer: "",
    timer: null,
  });

  const selectedIndex = useMemo(() => {
    const idx = options.findIndex((option) => option.value === value);
    return idx >= 0 ? idx : 0;
  }, [options, value]);

  const selectedOption = options[selectedIndex] ?? null;

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) {
      window.requestAnimationFrame(() => buttonRef.current?.focus());
    }
  }, []);

  const openMenu = useCallback(
    (initialIndex?: number) => {
      if (disabled || options.length === 0) return;
      setHighlightedIndex(initialIndex ?? selectedIndex);
      setOpen(true);
    },
    [disabled, options.length, selectedIndex],
  );

  const commitOption = useCallback(
    (index: number) => {
      const option = options[index];
      if (!option) return;
      closeMenu(true);
      if (option.value !== value) {
        onChange(option.value);
      }
    },
    [closeMenu, onChange, options, value],
  );

  // Close when clicking outside
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        closeMenu(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, closeMenu]);

  // Keep highlighted option visible inside the scrollable listbox
  useEffect(() => {
    if (!open) return;
    const node = listRef.current?.querySelector<HTMLElement>(
      `[data-option-index="${highlightedIndex}"]`,
    );
    node?.scrollIntoView({ block: "nearest" });
  }, [highlightedIndex, open]);

  // Clean up typeahead timer on unmount
  useEffect(() => {
    const state = typeaheadRef.current;
    return () => {
      if (state.timer !== null) window.clearTimeout(state.timer);
    };
  }, []);

  function handleTypeahead(char: string) {
    const state = typeaheadRef.current;
    if (state.timer !== null) window.clearTimeout(state.timer);
    state.buffer = `${state.buffer}${char.toLowerCase()}`;
    state.timer = window.setTimeout(() => {
      state.buffer = "";
      state.timer = null;
    }, 500);

    const matchIndex = options.findIndex((option) =>
      option.label.toLowerCase().startsWith(state.buffer),
    );
    if (matchIndex >= 0) {
      setHighlightedIndex(matchIndex);
      if (!open) openMenu(matchIndex);
    }
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;

    if (!open) {
      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "Enter" ||
        event.key === " "
      ) {
        event.preventDefault();
        openMenu(selectedIndex);
      } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        handleTypeahead(event.key);
      }
      return;
    }

    switch (event.key) {
      case "Escape":
        event.preventDefault();
        closeMenu(true);
        break;
      case "Tab":
        closeMenu(false);
        break;
      case "ArrowDown":
        event.preventDefault();
        setHighlightedIndex((current) => (current + 1) % options.length);
        break;
      case "ArrowUp":
        event.preventDefault();
        setHighlightedIndex((current) => (current - 1 + options.length) % options.length);
        break;
      case "Home":
        event.preventDefault();
        setHighlightedIndex(0);
        break;
      case "End":
        event.preventDefault();
        setHighlightedIndex(options.length - 1);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        commitOption(highlightedIndex);
        break;
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          handleTypeahead(event.key);
        }
    }
  }

  return (
    <div ref={containerRef} className={`relative min-w-0 flex-1 ${open ? "z-30" : "z-10"}`}>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-labelledby={labelId}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={open ? `${listboxId}-opt-${highlightedIndex}` : undefined}
        onClick={() => (open ? closeMenu(false) : openMenu(selectedIndex))}
        onKeyDown={onKeyDown}
        className={`flex min-h-[44px] w-full min-w-0 items-center justify-between gap-2 rounded-none border border-[#111111] px-3 py-2 text-left font-mono text-[11px] transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#111111] disabled:cursor-not-allowed disabled:border-[#E5E5E0] disabled:text-[#A3A3A3] ${
          open
            ? "bg-[#111111] text-[#F9F9F7]"
            : "bg-[#F9F9F7] text-[#111111] hover:bg-[#F5F5F5]"
        }`}
      >
        <span className="flex min-w-0 items-baseline gap-2 truncate">
          <span className="truncate font-bold">{selectedOption?.label ?? ""}</span>
          {selectedOption?.meta && (
            <span
              className={`shrink-0 text-[10px] tabular-nums ${
                open ? "text-[#E5E5E0]" : "text-[#737373]"
              }`}
            >
              {selectedOption.meta}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180 text-[#F9F9F7]" : "text-[#111111]"
          }`}
          strokeWidth={1.5}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          aria-labelledby={labelId}
          className="absolute left-0 right-0 top-full mt-1 max-h-72 overflow-y-auto overscroll-contain rounded-none border border-[#111111] bg-[#F9F9F7] shadow-[4px_4px_0_0_#111111]"
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            const isHighlighted = index === highlightedIndex;
            return (
              <li
                key={`${option.value}-${index}`}
                id={`${listboxId}-opt-${index}`}
                role="option"
                aria-selected={isSelected}
                data-option-index={index}
                onMouseEnter={() => setHighlightedIndex(index)}
                onMouseDown={(event) => {
                  // Prevent trigger blur before selection completes
                  event.preventDefault();
                }}
                onClick={() => commitOption(index)}
                className={`flex min-h-[40px] cursor-pointer items-center justify-between gap-3 border-b border-[#E5E5E0] px-3 py-2 font-mono text-[11px] last:border-b-0 transition-colors duration-100 ${
                  isHighlighted
                    ? "bg-[#111111] text-[#F9F9F7]"
                    : isSelected
                      ? "bg-[#F5F5F5] text-[#111111]"
                      : "bg-[#F9F9F7] text-[#111111]"
                } ${isSelected && !isHighlighted ? "border-l-[3px] border-l-[#CC0000] pl-[9px]" : ""}`}
              >
                <span className="flex min-w-0 items-center gap-2 truncate">
                  <span
                    className={`truncate ${isSelected ? "font-bold" : "font-normal"}`}
                  >
                    {option.label}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {option.meta && (
                    <span
                      className={`text-[10px] tabular-nums ${
                        isHighlighted ? "text-[#E5E5E0]" : "text-[#737373]"
                      }`}
                    >
                      {option.meta}
                    </span>
                  )}
                  {isSelected && (
                    <Check
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isHighlighted ? "text-[#F9F9F7]" : "text-[#CC0000]"
                      }`}
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
