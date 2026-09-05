export interface UserProfile {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  avatar_url: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface WatchlistRecord {
  id: string;
  user_id: string;
  symbol: string;
  created_at: string;
}

export interface UserCompareRecord {
  id: string;
  user_id: string;
  symbol: string;
  position: number;
  created_at: string;
  updated_at: string;
}
