import { CircleCheck, Mail, User } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Alert from '../components/Alert'
import AuthLayout from '../components/AuthLayout'
import InputField from '../components/InputField'
import PasswordInput from '../components/PasswordInput'
import PrimaryButton from '../components/PrimaryButton'
import { useAuth } from '../context/AuthContext'
import { getErrorMessage } from '../services/authService'
import {
  cleanNameInput, getNameError, getPasswordChecks, isStrongPassword, isValidEmail,
} from '../utils/validators'

const initialForm = { name: '', email: '', password: '', confirmPassword: '' }

function validate(form) {
  const errors = {}
  const nameError = getNameError(form.name)
  if (nameError) errors.name = nameError

  const email = form.email.trim()
  if (!email) errors.email = 'Email is required.'
  else if (!isValidEmail(email)) errors.email = 'Enter a valid email address, like name@company.com.'

  if (!form.password) errors.password = 'Password is required.'
  else if (!isStrongPassword(form.password)) errors.password = 'Password does not meet all the requirements below.'

  if (!form.confirmPassword) errors.confirmPassword = 'Please confirm your password.'
  else if (form.password !== form.confirmPassword) errors.confirmPassword = 'Passwords do not match.'
  return errors
}

export default function Signup() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const timerRef = useRef(null)

  const [form, setForm] = useState(initialForm)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  useEffect(() => () => clearTimeout(timerRef.current), [])

  const handleChange = (event) => {
    const { name } = event.target
    let { value } = event.target
    if (name === 'name') value = cleanNameInput(value)
    if (name === 'email' || name === 'password' || name === 'confirmPassword') value = value.replace(/\s/g, '')
    setForm((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => ({ ...prev, [name]: undefined }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setServerError('')

    const validationErrors = validate(form)
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }

    setLoading(true)
    try {
      await signUp({ name: form.name.trim().replace(/\s+/g, ' '), email: form.email.trim(), password: form.password })
      setSuccess(true)
      timerRef.current = setTimeout(() => {
        navigate('/login', { state: { registered: true } })
      }, 1500)
    } catch (error) {
      const message = getErrorMessage(error)
      if (error.response?.status === 409) setErrors({ email: message })
      else setServerError(message)
    } finally {
      setLoading(false)
    }
  }

  const checks = getPasswordChecks(form.password)

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start managing data quality with DataPulse."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-sky-400 hover:text-violet-400">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate autoComplete="off" className="space-y-4">
        {success && <Alert type="success">Account created successfully! Redirecting you to sign in…</Alert>}
        {serverError && <Alert>{serverError}</Alert>}

        <InputField
          id="name"
          name="name"
          label="Full name"
          icon={User}
          placeholder="Aarav Sharma"
          autoComplete="off"
          maxLength={60}
          value={form.name}
          onChange={handleChange}
          error={errors.name}
        />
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

        <div>
          <PasswordInput
            id="password"
            name="password"
            label="Password"
            placeholder="Create a strong password"
            autoComplete="new-password"
            maxLength={72}
            value={form.password}
            onChange={handleChange}
            error={errors.password}
          />
          {form.password && (
            <ul className="mt-2.5 grid grid-cols-1 gap-1 sm:grid-cols-2">
              {checks.map((check) => (
                <li
                  key={check.id}
                  className={`flex items-center gap-1.5 text-xs ${check.passed ? 'text-emerald-400' : 'text-slate-500'}`}
                >
                  <CircleCheck className="h-3.5 w-3.5" />
                  {check.label}
                </li>
              ))}
            </ul>
          )}
        </div>

        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          label="Confirm password"
          placeholder="Re-enter your password"
          autoComplete="new-password"
          maxLength={72}
          value={form.confirmPassword}
          onChange={handleChange}
          error={errors.confirmPassword}
        />

        <PrimaryButton
          type="submit"
          loading={loading || success}
          loadingText={success ? 'Redirecting…' : 'Creating account…'}
        >
          Create account
        </PrimaryButton>
      </form>
    </AuthLayout>
  )
}