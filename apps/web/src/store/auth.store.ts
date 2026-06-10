import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AuthUser {
  id: string
  email: string
  nombre: string
  rol: 'ADMIN' | 'RRHH' | 'CONSULTA'
}

interface AuthStore {
  user: AuthUser | null
  setUser: (user: AuthUser | null) => void
  logout: () => void
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      setUser: (user) => set({ user }),
      logout: () => {
        set({ user: null })
        window.location.href = '/login'
      },
    }),
    { name: 'espert-sueldos-auth' },
  ),
)
