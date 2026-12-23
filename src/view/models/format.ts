// Compact mesh container shared by the bake (Node) and the loader (browser).
export interface MeshRec { name: string; bone: string; group: string; order: number; sherdOf?: string; nv: number; ni: number; lo: number[]; hi: number[]; at: number }
export interface Pack { meshes: MeshRec[]; data: string }
/** Bytes per vertex: position u16x3, normal octahedral i16x2, colour sRGB u8x3, surf u8x4. Then u16 indices, padded to even. */
export const VSIZE = 17;
export const recSize = (nv: number, ni: number) => { const v = nv * VSIZE; return v + (v & 1) + ni * 2; };
