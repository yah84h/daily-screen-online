import { createContext, useContext, useEffect, useRef } from 'react';
import type { Tab } from '../store';

export type Question = { title: string; text?: string; action: string; danger?: boolean };

/** What every part of the control room can ask the shell to do. */
export type Room = {
  /** Open a page, optionally at an element id and/or a named panel of a deep editor. */
  go: (tab: Tab, options?: { anchor?: string; section?: string }) => void;
  /** The deep-editor panel last asked for; `at` changes on every request. */
  section: { id: string; at: number } | null;
  /** Open the schedule dialog, with a day already chosen when given. */
  schedule: (date?: string) => void;
  scheduleDate: string;
  /** Switch the operated screen, asking first when there are unsaved edits. */
  switchScreen: (id: string) => void;
  openModes: () => void;
  openSearch: () => void;
  startTour: () => void;
  openWelcome: () => void;
  /** Styled replacement for window.confirm. Resolves false when dismissed. */
  ask: (question: Question) => Promise<boolean>;
  /** Publish the draft to the selected screen and show it land on the on-air monitor. */
  publish: () => Promise<void>;
  /** A publish is on its way: the on-air monitor keeps the old picture until it lands. */
  flying: boolean;
  /** When the last publish of this visit landed (ms), 0 before that. */
  landed: number;
};

export const RoomContext = createContext<Room | null>(null);

export function useRoom() {
  const room = useContext(RoomContext);
  if (!room) throw Error('useRoom outside the control room');
  return room;
}

/** Calls `open` once for each request to show one of a deep editor's panels. */
export function useRequestedSection(open: (id: string) => void) {
  const { section } = useRoom();
  const seen = useRef(0);
  const latest = useRef(open);
  latest.current = open;
  useEffect(() => {
    if (!section || seen.current === section.at) return;
    seen.current = section.at;
    latest.current(section.id);
  }, [section]);
}
