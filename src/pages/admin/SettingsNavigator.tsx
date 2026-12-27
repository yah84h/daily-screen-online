import { Children, isValidElement, useState, type ReactNode } from 'react';
import { useRequestedSection } from './room/context';
import { Sections } from './room/Sections';
import { SettingsSection } from './SettingsSection';

type Panel = { title: string; description?: string; children: ReactNode };

/**
 * The classes background's settings: its <SettingsSection> children as one list with a single
 * section open. Only the open section is mounted. Search can ask for a section by its title.
 */
export function SettingsNavigator({ children }: { children: ReactNode }) {
  const panels = Children.toArray(children).filter(
    (child): child is React.ReactElement<Panel> =>
      isValidElement<Panel>(child) && child.type === SettingsSection,
  );
  const [active, setActive] = useState(panels[0]?.props.title || '');
  useRequestedSection((title) => {
    if (panels.some((panel) => panel.props.title === title)) setActive(title);
  });
  return (
    <Sections
      label="أدوات الخلفية"
      items={panels.map(({ props }) => ({
        id: props.title,
        title: props.title,
        hint: props.description,
      }))}
      active={active}
      onChange={setActive}
    >
      {panels.find((panel) => panel.props.title === active)?.props.children}
    </Sections>
  );
}
