import { LoaderCircle } from 'lucide-react'

export default function FullPageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#05070d]">
      <LoaderCircle className="h-8 w-8 animate-spin text-indigo-400" aria-label="Loading" />
    </div>
  )
}