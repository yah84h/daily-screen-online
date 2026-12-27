import { useEffect } from 'react';
import type { AdminData } from '@/lib/api';
import { examOf, newExamBoard, nextExamDay } from '@/lib/exam';
import { riyadhToday } from '@/lib/types';
import { useAdmin } from './store';

/** Suggested while typing a subject; anything else can be written too. */
export const examSubjects = [
  'الرياضيات',
  'الفيزياء',
  'الكيمياء',
  'الأحياء',
  'علوم الأرض والفضاء',
  'اللغة العربية',
  'اللغة الإنجليزية',
  'الدراسات الإسلامية',
  'الدراسات الاجتماعية',
  'التقنية الرقمية',
  'التفكير الناقد',
];

/** The newest published or scheduled post holding that day's board. */
export const savedExam = (data: AdminData | null, date: string) =>
  [data?.current, ...(data?.schedule || []), ...(data?.history || [])]
    .filter((post) => examOf(post?.content)?.date === date)
    .sort((a, b) => b!.created_at.localeCompare(a!.created_at))[0];

/** Gives the draft a board as soon as the mode needs one, without counting it as an edit. */
export function useExamDraft(on: boolean) {
  const { data, content, setContent, dirty } = useAdmin();
  useEffect(() => {
    if (!on || !data || examOf(content)) return;
    const today = riyadhToday();
    const last = [savedExam(data, today), data.current, ...data.history]
      .map((post) => examOf(post?.content))
      .find(Boolean);
    const exam = !last
      ? newExamBoard(today)
      : last.date === today
        ? last
        : nextExamDay(last, today);
    setContent({ ...content, exam }, dirty);
  });
}
