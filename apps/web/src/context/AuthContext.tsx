import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/supabaseClient';
import { loadWorkspace, type WorkspaceState } from '@/lib/workspaceStore';

export interface UserProfile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  interests: string[];
  competitive_rating: number;
  xp: number;
  level: number;
  is_public: boolean;
  privacy_settings: {
    showRating?: boolean;
    showFriends?: boolean;
    showHeatmap?: boolean;
    showMatches?: boolean;
  };
}

interface AuthContextValue {
  configured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, username: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  migrateGuestProjectToCloud: () => Promise<{ projectId: string | null; error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (data) {
      setProfile(data as UserProfile);
    }
  }, []);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session?.user) {
        void loadProfile(data.session.user.id);
      }
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        void loadProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = async (email: string, password: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return { error: 'Supabase Auth is not configured.' };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  };

  const signUp = async (email: string, password: string, username: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return { error: 'Supabase Auth is not configured.' };
    const cleanUsername = username.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (cleanUsername.length < 3) {
      return { error: 'Username must be at least 3 alphanumeric characters.' };
    }
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: cleanUsername,
          display_name: cleanUsername,
        },
      },
    });
    return { error: error ? error.message : null };
  };

  const signOut = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (session?.user) {
      await loadProfile(session.user.id);
    }
  };

  const migrateGuestProjectToCloud = async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !session?.user) {
      return { projectId: null, error: 'You must be signed in to migrate projects.' };
    }
    const localWs: WorkspaceState = await loadWorkspace();
    const { data: project, error: projErr } = await supabase
      .from('projects')
      .insert({
        owner_id: session.user.id,
        title: localWs.projectName || 'Migrated Guest Project',
        description: 'Imported from local browser workspace',
        is_public: false,
      })
      .select('id')
      .single();

    if (projErr || !project) {
      return { projectId: null, error: projErr?.message ?? 'Failed to create cloud project.' };
    }

    const fileRows = localWs.nodes.map((n) => ({
      project_id: project.id as string,
      path: n.path,
      language: n.language ?? 'python',
      content: n.content ?? '',
      is_folder: n.kind === 'folder',
    }));

    if (fileRows.length > 0) {
      const { error: filesErr } = await supabase.from('project_files').insert(fileRows);
      if (filesErr) {
        return { projectId: project.id as string, error: filesErr.message };
      }
    }

    return { projectId: project.id as string, error: null };
  };

  return (
    <AuthContext.Provider
      value={{
        configured: isSupabaseConfigured,
        loading,
        session,
        user: session?.user ?? null,
        profile,
        signIn,
        signUp,
        signOut,
        refreshProfile,
        migrateGuestProjectToCloud,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
