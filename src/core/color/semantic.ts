import type { RGB } from '../types';
import { labToLch, rgbToLab } from './convert';

export type Status = 'success' | 'error' | 'warning' | 'info';

// what a status colour conventionally means, from its hue
export function statusOf(rgb: RGB): Status | null {
  const [, C, h] = labToLch(rgbToLab(rgb));
  if (C < 15) return null;
  if (h >= 345 || h < 50) return 'error';
  if (h < 105) return 'warning';
  if (h < 175) return 'success';
  if (h < 315) return 'info';
  return null;
}

export const STATUS_ICON: Record<Status, string> = { success: '✓', error: '✕', warning: '!', info: 'i' };
export const STATUS_LABEL: Record<Status, string> = { success: 'OK', error: 'Error', warning: 'Warning', info: 'Info' };
