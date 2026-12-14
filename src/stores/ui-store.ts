"use client";

import { create } from "zustand";

interface UiState {
  mobileSidebarOpen: boolean;
  sidebarCollapsed: boolean;
  omniboxOpen: boolean;
  aiDrawerOpen: boolean;
  aiQueuedPrompt: string | null;
  quickReminderModalOpen: boolean;
  setMobileSidebarOpen: (open: boolean) => void;
  toggleMobileSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebarCollapsed: () => void;
  setOmniboxOpen: (open: boolean) => void;
  openAiDrawerWithPrompt: (prompt?: string) => void;
  setAiDrawerOpen: (open: boolean) => void;
  clearAiQueuedPrompt: () => void;
  setQuickReminderModalOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  mobileSidebarOpen: false,
  sidebarCollapsed: false,
  omniboxOpen: false,
  aiDrawerOpen: false,
  aiQueuedPrompt: null,
  quickReminderModalOpen: false,
  setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),
  toggleMobileSidebar: () =>
    set((state) => ({ mobileSidebarOpen: !state.mobileSidebarOpen })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  toggleSidebarCollapsed: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setOmniboxOpen: (open) => set({ omniboxOpen: open }),
  openAiDrawerWithPrompt: (prompt) =>
    set({
      aiDrawerOpen: true,
      aiQueuedPrompt: prompt ?? null,
    }),
  setAiDrawerOpen: (open) => set({ aiDrawerOpen: open }),
  clearAiQueuedPrompt: () => set({ aiQueuedPrompt: null }),
  setQuickReminderModalOpen: (open) => set({ quickReminderModalOpen: open }),
}));
