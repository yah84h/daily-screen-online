import type { ReactNode } from 'react';

/** One named group of settings. Rendered by <SettingsNavigator>, which reads these props. */
export function SettingsSection({
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return <>{children}</>;
}
