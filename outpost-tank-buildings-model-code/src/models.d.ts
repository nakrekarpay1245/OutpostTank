import type { Group } from 'three';
export const ASSETS: { id: string; bounds: number[]; pivots: string[] }[];
export function buildAll(): { id: string; bounds: number[]; pivots: string[]; root: Group }[];
