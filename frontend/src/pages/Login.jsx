import { Mail } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Alert from '../components/Alert'
import AuthLayout from '../components/AuthLayout'
import InputField from '../components/InputField'
import PasswordInput from '../components/PasswordInput'
import PrimaryButton from '../components/PrimaryButton'
import { useAuth } from '../context/AuthContext'
import { getErrorMessage } from '../services/authService'
import { isValidEmail } from '../utils/validators'

export default function Login() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [form, setForm] = useState({ email: '', password: '', rememberMe: false })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleChange = (event) => {
    const { name, type, checked } = event.target
    const value = type === 'checkbox' ? checked : event.target.value.replace(/\s/g, '')
    setForm((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => ({ ...prev, [name]: undefined }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setServerError('')

    const validationErrors = {}
    const email = form.email.trim()
    if (!email) validationErrors.email = 'Email is required.'
    else if (!isValidEmail(email)) validationErrors.email = 'Enter a valid email address, like name@company.com.'
    if (!form.password) validationErrors.password = 'Password is required.'

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }

    setLoading(true)
    try {
      await signIn({ email, password: form.password, rememberMe: form.rememberMe })
      navigate(location.state?.from?.pathname || '/dashboard', { replace: true })
    } catch (error) {
      setServerError(getErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your DataPulse workspace."
      footer={
        <>
          New to DataPulse?{' '}
          <Link to="/signup" className="font-semibold text-sky-400 hover:text-violet-400">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate autoComplete="off" className="space-y-4">
        {location.state?.registered && !serverError && (
          <Alert type="success">Account created successfully. Please sign in.</Alert>
        )}
        {serverError && <Alert>{serverError}</Alert>}

        <InputField
          id="email"
          name="email"
          type="email"
          label="Work email"
          icon={Mail}
          placeholder="you@company.com"
          autoComplete="off"
          maxLength={254}
          value={form.email}
          onChange={handleChange}
          error={errors.email}
        />
        <PasswordInput
          id="password"
          name="password"
          label="Password"
          placeholder="Enter your password"
          autoComplete="new-password"
          maxLength={128}
          value={form.password}
          onChange={handleChange}
          error={errors.password}
        />

        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-400">
          <input
            type="checkbox"
            name="rememberMe"
            checked={form.rememberMe}
            onChange={handleChange}
            className="h-4 w-4 rounded accent-indigo-500"
          />
          Remember me
        </label>

        <PrimaryButton type="submit" loading={loading} loadingText="Signing in…">
          Sign in
        </PrimaryButton>
      </form>
    </AuthLayout>
  )
}