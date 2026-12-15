import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage } from '../services/authService'
import { listDatasets } from '../services/dataService'

export default function useDatasets() {
  const [datasets, setDatasets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    try {
      setDatasets(await listDatasets())
      setError('')
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  return { datasets, loading, error, reload }
}