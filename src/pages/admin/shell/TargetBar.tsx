/** Paired TVs that checked in during the last 90 seconds. */
export const onlineCount = (devices: { last_seen_at?: string | null }[] = []) =>
  devices.filter(
    (device) => device.last_seen_at && Date.now() - Date.parse(device.last_seen_at) < 90000,
  ).length;
