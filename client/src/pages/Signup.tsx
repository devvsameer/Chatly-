import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { AuthShell } from '../components/AuthShell'
import { Button } from '../components/Button'
import { Field } from '../components/Field'
import { AlertCircleIcon, EyeIcon, EyeOffIcon } from '../components/icons'
import { errorMessage } from '../lib/errors'
import { useAuthStore } from '../store/authStore'

const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/

interface FormErrors {
  username?: string
  password?: string
  confirm?: string
}

export function SignupPage() {
  const signup = useAuthStore((state) => state.signup)
  const status = useAuthStore((state) => state.status)
  const navigate = useNavigate()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'authed') return <Navigate to="/" replace />

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors: FormErrors = {}
    const trimmed = username.trim().toLowerCase()
    if (!trimmed) nextErrors.username = 'Choose a username'
    else if (!USERNAME_REGEX.test(trimmed)) {
      nextErrors.username = 'Use 3–20 letters, numbers or underscores'
    }
    if (!password) nextErrors.password = 'Choose a password'
    else if (password.length < 6) nextErrors.password = 'Use at least 6 characters'
    if (!confirm) nextErrors.confirm = 'Confirm your password'
    else if (confirm !== password) nextErrors.confirm = 'Passwords do not match'

    setErrors(nextErrors)
    setServerError(null)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      await signup(trimmed, password)
      navigate('/', { replace: true })
    } catch (error) {
      setServerError(errorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Pick a username, choose a password, and start chatting."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand-700 hover:underline dark:text-brand-400">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {serverError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
          >
            <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        ) : null}

        <Field
          label="Username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="your_username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          error={errors.username}
          hint="3–20 characters: lowercase letters, numbers or underscores."
        />

        <Field
          label="Password"
          name="password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="At least 6 characters"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="rounded-lg p-2 text-slate-400 transition hover:text-slate-600 dark:hover:text-slate-200"
            >
              {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
            </button>
          }
        />

        <Field
          label="Confirm password"
          name="confirm"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          error={errors.confirm}
        />

        <Button type="submit" size="md" loading={submitting} className="w-full">
          {submitting ? 'Creating account…' : 'Create account'}
        </Button>

        <p className="text-center text-xs leading-relaxed text-slate-400 dark:text-slate-500">
          By creating an account you agree to keep it kind. Your password is stored only as a bcrypt
          hash.
        </p>
      </form>
    </AuthShell>
  )
}
