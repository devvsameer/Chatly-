import { create } from 'zustand'

interface UiState {
  mobileSidebarOpen: boolean
  openSidebar: () => void
  closeSidebar: () => void
  toggleSidebar: () => void
}

export const useUiStore = create<UiState>()((set) => ({
  mobileSidebarOpen: false,
  openSidebar: () => set({ mobileSidebarOpen: true }),
  closeSidebar: () => set({ mobileSidebarOpen: false }),
  toggleSidebar: () => set((state) => ({ mobileSidebarOpen: !state.mobileSidebarOpen })),
}))
