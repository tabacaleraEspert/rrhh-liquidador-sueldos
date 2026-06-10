import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { Building2, Lock, Mail, Loader2 } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/auth.store'
import { cn } from '@/lib/utils'

interface LoginForm {
  email: string
  password: string
}

export function LoginPage() {
  const navigate = useNavigate()
  const setUser = useAuthStore((s) => s.setUser)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>()

  const onSubmit = async (data: LoginForm) => {
    setError(null)
    try {
      const res = await api.post<{ user: { id: string; email: string; nombre: string; rol: 'ADMIN' | 'RRHH' | 'CONSULTA' } }>('/auth/login', data)
      setUser(res.data.user)
      navigate('/dashboard')
    } catch {
      setError('Email o contraseña incorrectos')
    }
  }

  return (
    <div className="card bg-base-200/80 backdrop-blur-md border border-base-300 shadow-2xl">
      <div className="card-body p-8 gap-6">
        {/* Header */}
        <div className="text-center">
          <div className="inline-flex p-3 bg-primary/10 rounded-2xl mb-4">
            <Building2 className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-base-content">Liquidador de Sueldos</h1>
          <p className="text-sm text-base-content/50 mt-1">Tabacalera Espert S.A.</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <div className="form-control">
            <label className="label">
              <span className="label-text text-base-content/70">Email</span>
            </label>
            <label className={cn('input flex items-center gap-2 bg-base-300/50', errors.email && 'input-error')}>
              <Mail className="w-4 h-4 text-base-content/40" />
              <input
                type="email"
                placeholder="usuario@espert.com"
                className="grow"
                {...register('email', { required: true })}
              />
            </label>
          </div>

          <div className="form-control">
            <label className="label">
              <span className="label-text text-base-content/70">Contraseña</span>
            </label>
            <label className={cn('input flex items-center gap-2 bg-base-300/50', errors.password && 'input-error')}>
              <Lock className="w-4 h-4 text-base-content/40" />
              <input
                type="password"
                placeholder="••••••••"
                className="grow"
                {...register('password', { required: true })}
              />
            </label>
          </div>

          {error && (
            <div className="alert alert-error py-2 text-sm">
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn btn-primary mt-2"
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Ingresar
          </button>
        </form>
      </div>
    </div>
  )
}
