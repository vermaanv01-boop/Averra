import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../utils/errors.js'
import { learningWorkspaceService } from '../services/index.js'

function normalizeError(error) {
  return error instanceof ApiError
    ? error
    : new ApiError(error?.message || 'Something went wrong. Please try again.')
}

export function useLearningWorkspaceRequest(fetcher, key, enabled = true) {
  const requestIdRef = useRef(0)
  const [reloadKey, setReloadKey] = useState(0)
  const [state, setState] = useState({ workspace: null, loading: false, error: null })

  useEffect(() => {
    if (!enabled || !key) {
      requestIdRef.current += 1
      setState({ workspace: null, loading: false, error: null })
      return undefined
    }

    const requestId = ++requestIdRef.current
    setState((current) => ({ ...current, loading: true, error: null }))

    fetcher(key)
      .then((data) => {
        if (requestId !== requestIdRef.current) return
        setState({ workspace: data?.workspace || null, loading: false, error: null })
      })
      .catch((caught) => {
        if (requestId !== requestIdRef.current) return
        setState({ workspace: null, loading: false, error: normalizeError(caught) })
      })

    return () => {
      requestIdRef.current += 1
    }
  }, [fetcher, key, reloadKey, enabled])

  const reload = useCallback(() => setReloadKey((value) => value + 1), [])
  const setWorkspace = useCallback(
    (workspace) => setState({ workspace, loading: false, error: null }),
    []
  )
  const clearError = useCallback(() => setState((current) => ({ ...current, error: null })), [])

  return { ...state, reload, setWorkspace, clearError }
}

export default function useLearningWorkspace(id) {
  return useLearningWorkspaceRequest(learningWorkspaceService.getById, id, Boolean(id))
}

export function useExchangeWorkspaceLookup(exchangeRequestId) {
  return useLearningWorkspaceRequest(
    learningWorkspaceService.getByExchange,
    exchangeRequestId,
    Boolean(exchangeRequestId)
  )
}
