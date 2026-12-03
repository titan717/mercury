import { create } from "zustand";

/** App-chrome state: which global dialog is open. */
interface MxState {
  palette: boolean;
  compose: boolean;
  createDock: boolean;
  joinDock: boolean;
  openPalette: () => void;
  openCompose: () => void;
  openCreateDock: () => void;
  openJoinDock: () => void;
  close: () => void;
}

export const useMx = create<MxState>((set) => ({
  palette: false,
  compose: false,
  createDock: false,
  joinDock: false,
  openPalette: () =>
    set({ palette: true, compose: false, createDock: false, joinDock: false }),
  openCompose: () =>
    set({ compose: true, palette: false, createDock: false, joinDock: false }),
  openCreateDock: () =>
    set({ createDock: true, palette: false, compose: false, joinDock: false }),
  openJoinDock: () =>
    set({ joinDock: true, palette: false, compose: false, createDock: false }),
  close: () =>
    set({ palette: false, compose: false, createDock: false, joinDock: false }),
}));
