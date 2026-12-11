import Pusher from "pusher-js";

let pusherClient: Pusher | null | undefined;

// NEXT_PUBLIC_SITE_URL ki tarah hi seedha process.env se - build-time
// inline hota hai, isliye @/env ke through nahi jaata.
export function getPusherClient(): Pusher | null {
  if (pusherClient !== undefined) return pusherClient;

  const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

  pusherClient =
    key && cluster
      ? new Pusher(key, { cluster, authEndpoint: "/api/pusher/auth" })
      : null;

  return pusherClient;
}
