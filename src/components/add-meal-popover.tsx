'use client';

import { useEffect, useRef, useState } from 'react';
import { AddMealForm, type RecipeOption } from './add-meal-form';

/** "+ Add meal" button that opens the form in a small popover and closes it on success, Escape or outside click. */
export function AddMealPopover({
  date,
  recipes,
  defaultServings,
}: {
  date: string;
  recipes: RecipeOption[];
  defaultServings: number;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative lg:mt-auto lg:w-full">
      <button
        type="button"
        className="btn-ghost px-2 py-1 text-xs"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        + Add meal
      </button>
      {open ? (
        <div className="border-line bg-surface absolute right-0 z-10 mt-1 w-72 rounded-xl border p-3 shadow-lg lg:left-0">
          <AddMealForm
            date={date}
            recipes={recipes}
            defaultServings={defaultServings}
            onDone={() => setOpen(false)}
          />
        </div>
      ) : null}
    </div>
  );
}
