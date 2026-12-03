import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Product = {
  id: string;
  name: string;
  price: number;
  original_price?: number;
  image_url: string;
  category: string;
  badge?: string;
  stock: number;
  created_at: string;
};

export type LiveSession = {
  id: string;
  title: string;
  host_name: string;
  host_avatar?: string;
  thumbnail_url: string;
  viewer_count: number;
  stream_url: string;
  status: 'live' | 'upcoming' | 'ended';
  products: string[];
  started_at: string;
};

export type Order = {
  id: string;
  user_id: string;
  product_id: string;
  quantity: number;
  total_price: number;
  status: 'pending' | 'confirmed' | 'shipped' | 'delivered';
  created_at: string;
};
