import { useEffect, useState } from 'react'
import { backendUrl } from '../shared/settings'

const API = backendUrl()

interface JobInfo { id: string; status: string }

/** Poll dos jobs do backend; devolve o conjunto de jobIds em andamento. */
export function useActiveJobs(intervalMs = 3000): Set<string> {
  const [active, setActive] = useState<Set<string>>(new Set())

  useEffect(() => {
    let alive = true
    async function poll() {
      try {
        const res = await fetch(`${API}/api/jobs`)
        if (!res.ok) return
        const { jobs } = (await res.json()) as { jobs: JobInfo[] }
        if (!alive) return
        setActive(new Set(
          jobs.filter((j) => j.status === 'running' || j.status === 'queued').map((j) => j.id),
        ))
      } catch {
        /* backend fora do ar — ignora */
      }
    }
    poll()
    const t = setInterval(poll, intervalMs)
    return () => { alive = false; clearInterval(t) }
  }, [intervalMs])

  return active
}
