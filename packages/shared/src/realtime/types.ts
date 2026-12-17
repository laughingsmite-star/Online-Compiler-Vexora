export type RoomMode = '1v1' | 'tournament' | 'team' | 'race';
export type RoomStatus = 'lobby' | 'in_progress' | 'completed' | 'cancelled';

export interface RoomMemberState {
  userId: string;
  username: string;
  team?: string | null;
  isReady: boolean;
  rating: number;
  lastVerdict?: string;
  acceptedAt?: string | null;
}

export interface RoomSyncState {
  roomId: string;
  code: string;
  hostId: string;
  mode: RoomMode;
  status: RoomStatus;
  problemId?: string | null;
  matchId?: string | null;
  startedAt?: string | null;
  endsAt?: string | null;
  winnerId?: string | null;
  members: RoomMemberState[];
}

export type RealtimeChannelEvent =
  | { type: 'room_updated'; roomId: string; timestamp: number }
  | { type: 'member_ready'; roomId: string; userId: string; isReady: boolean }
  | { type: 'match_started'; roomId: string; matchId: string; problemId: string; endsAt: string }
  | { type: 'submission_result'; roomId: string; userId: string; verdict: string; passedCount: number; totalCount: number }
  | { type: 'match_finished'; roomId: string; winnerId: string | null };

export interface RealtimePresenceUser {
  userId: string;
  username: string;
  onlineAt: string;
}

/**
 * Provider-independent Realtime transport seam.
 * Implemented by Supabase Realtime today; swappable for Durable Objects / WebSockets later.
 */
export interface RealtimeTransport {
  connectRoom(
    roomId: string,
    user: { userId: string; username: string },
    onEvent: (event: RealtimeChannelEvent) => void,
    onPresence: (users: RealtimePresenceUser[]) => void
  ): () => void;
  broadcastEvent(roomId: string, event: RealtimeChannelEvent): Promise<void>;
}
