import type {
  RealtimeChannelEvent,
  RealtimePresenceUser,
  RealtimeTransport,
} from '@vexora/shared';
import { getSupabaseClient } from '@/lib/supabase/supabaseClient';

export function createSupabaseRealtimeTransport(): RealtimeTransport {
  const channels = new Map<string, ReturnType<NonNullable<ReturnType<typeof getSupabaseClient>>['channel']>>();

  return {
    connectRoom(roomId, user, onEvent, onPresence) {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return () => {};
      }

      const channel = supabase.channel(`vexora-room:${roomId}`, {
        config: {
          presence: { key: user.userId },
        },
      });

      channel.on('broadcast', { event: 'room_event' }, ({ payload }) => {
        if (payload) {
          onEvent(payload as RealtimeChannelEvent);
        }
      });

      channel.on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<{ username?: string; onlineAt?: string }>();
        const users: RealtimePresenceUser[] = [];
        for (const [uid, metas] of Object.entries(state)) {
          const first = metas[0];
          users.push({
            userId: uid,
            username: first?.username ?? 'player',
            onlineAt: first?.onlineAt ?? new Date().toISOString(),
          });
        }
        onPresence(users);
      });

      channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            username: user.username,
            onlineAt: new Date().toISOString(),
          });
        }
      });

      channels.set(roomId, channel);
      return () => {
        void supabase.removeChannel(channel);
        channels.delete(roomId);
      };
    },

    async broadcastEvent(roomId, event) {
      const channel = channels.get(roomId);
      if (!channel) return;
      await channel.send({
        type: 'broadcast',
        event: 'room_event',
        payload: event,
      });
    },
  };
}
