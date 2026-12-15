const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/
const NAME_REGEX = /^\p{L}+(?:[ .'-]\p{L}+)*\.?$/u

export const isValidEmail = (value) => {
  const v = value.trim()
  return v.length <= 254 && EMAIL_REGEX.test(v)
}

/** Remove characters that are not allowed in a name (digits, symbols). */
export const cleanNameInput = (value) => value.replace(/[^\p{L}\s.'-]/gu, '').replace(/\s{2,}/g, ' ')

export const getNameError = (value) => {
  const v = value.trim().replace(/\s+/g, ' ')
  if (!v) return 'Full name is required.'
  if (v.length < 2) return 'Name must be at least 2 characters.'
  if (v.length > 60) return 'Name must be at most 60 characters.'
  if (!NAME_REGEX.test(v)) return 'Name can contain only letters, spaces, . \' and -.'
  return null
}

export const getPasswordChecks = (password) => [
  { id: 'length', label: '8 to 72 characters', passed: password.length >= 8 && password.length <= 72 },
  { id: 'upper', label: 'One uppercase letter', passed: /[A-Z]/.test(password) },
  { id: 'lower', label: 'One lowercase letter', passed: /[a-z]/.test(password) },
  { id: 'number', label: 'One number', passed: /\d/.test(password) },
  { id: 'special', label: 'One special character', passed: /[^A-Za-z0-9\s]/.test(password) },
  { id: 'space', label: 'No spaces', passed: password.length > 0 && !/\s/.test(password) },
]

export const isStrongPassword = (password) => getPasswordChecks(password).every((c) => c.passed)