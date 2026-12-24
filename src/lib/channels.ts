/** Places a live can be sent to besides our own site. Shared by the server and the screens. */
export const PLATFORMS = ['facebook', 'instagram', 'tiktok', 'youtube', 'other'] as const;
export type Platform = (typeof PLATFORMS)[number];

type Info = {
  label: string; color: string;
  /** address that is the same for everybody; empty = the platform shows a new one each time */
  server: string;
  /** the key can be kept for the next live (YouTube; Facebook with "persistent key") */
  reusable: boolean;
  /** where the seller copies the key */
  link: string;
};
export const PLATFORM: Record<Platform, Info> = {
  facebook: { label: 'Facebook', color: '#1877F2', server: 'rtmps://live-api-s.facebook.com:443/rtmp/', reusable: true, link: 'https://www.facebook.com/live/create' },
  instagram: { label: 'Instagram', color: '#E1306C', server: '', reusable: false, link: 'https://www.instagram.com/' },
  tiktok: { label: 'TikTok', color: '#111111', server: '', reusable: false, link: 'https://livecenter.tiktok.com/producer' },
  youtube: { label: 'YouTube', color: '#FF0000', server: 'rtmps://a.rtmps.youtube.com/live2', reusable: true, link: 'https://studio.youtube.com/' },
  other: { label: 'RTMP', color: '#7d776e', server: '', reusable: true, link: '' },
};

/** What the browser may know about a saved channel (never the whole key). */
export type Channel = { id: string; platform: Platform; name: string | null; server_url: string; key_hint: string; updated_at: string };
export type EncoderState = {
  session: { id: string; title: string; status: string; product_ids: string[]; pinned_product_index: number | null; signal_at: string | null };
  signal: boolean;
  conn: { server: string; key: string } | null;
  /** ids of the channels this live is being sent to */
  sending: string[];
};
