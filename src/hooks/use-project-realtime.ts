"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { getPusherClient } from "@/lib/pusher-client"

export function useProjectRealtime(projectId: string) {
  const router = useRouter()

  useEffect(() => {
    const pusher = getPusherClient()
    if (!pusher) return

    const channelName = `private-project-${projectId}`
    const channel = pusher.subscribe(channelName)

    channel.bind("task-changed", () => {
      router.refresh()
    })

    return () => {
      channel.unbind("task-changed")
      pusher.unsubscribe(channelName)
    }
  }, [projectId, router])
}
