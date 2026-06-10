import { Outlet } from 'react-router-dom'
import { BackgroundBeams } from '@/components/ui/background-beams'

export function AuthLayout() {
  return (
    <div className="relative min-h-screen flex items-center justify-center bg-base-100 overflow-hidden">
      <BackgroundBeams />
      <div className="relative z-10 w-full max-w-md px-4">
        <Outlet />
      </div>
    </div>
  )
}
