export interface ActiveAppSession {
  id: string;
  user_id: string;
  app_id: string;
  device_fingerprint: string;
  launch_token: string;
  expires_at: string;
  last_ping_at: string;
}
