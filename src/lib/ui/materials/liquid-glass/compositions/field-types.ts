import type { Snippet } from 'svelte';
import type { SurfaceOptions } from '../vendor';
export type GlassLook = Pick<SurfaceOptions, 'appearance' | 'material' | 'specular' | 'tint' | 'adaptive'> & { class?: string };

export type FieldProps = GlassLook & {
  label?: string;
  placeholder?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  inputRef?: HTMLInputElement;
};

export type GlassSearchFieldProps = FieldProps & { expandable?: boolean; focusRing?: boolean };
export type GlassComposerProps = FieldProps & { onSend: (message: string) => void; sendLabel?: string };
export type GlassNoticeProps = GlassLook & {
  children: Snippet;
  action?: { label: string; onClick: () => void };
  onDismiss?: () => void;
};
