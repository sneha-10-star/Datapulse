import { Eye, EyeOff, Lock } from 'lucide-react'
import { useState } from 'react'
import InputField from './InputField'

export default function PasswordInput(props) {
  const [visible, setVisible] = useState(false)

  return (
    <InputField
      {...props}
      icon={Lock}
      type={visible ? 'text' : 'password'}
      rightSlot={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="rounded-lg p-1.5 text-slate-500 transition hover:text-white"
        >
          {visible ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
        </button>
      }
    />
  )
}