"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { getPusherClient } from "@/lib/pusher-client"

export function useWorkspaceRealtime(workspaceId: string) {
  const router = useRouter()

  useEffect(() => {
    const pusher = getPusherClient()
    if (!pusher) return

    const channelName = `private-workspace-${workspaceId}`
    const channel = pusher.subscribe(channelName)

    channel.bind("members-changed", () => {
      router.refresh()
    })

    return () => {
      channel.unbind("members-changed")
      pusher.unsubscribe(channelName)
    }
  }, [workspaceId, router])
}
