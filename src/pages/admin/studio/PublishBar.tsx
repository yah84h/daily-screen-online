import { examReady } from '@/lib/exam';
import { mediaSlideshowOf } from '@/lib/slideshow';
import { useAdmin } from '../store';

/** Whether the draft has enough content to publish in the current display mode. */
export function useReadyToPublish() {
  const { content, template } = useAdmin();
  const mode = template.displayMode || 'daily';
  return mode === 'presentation'
    ? !!content.presentation?.slides.length
    : mode === 'slideshow'
      ? !!mediaSlideshowOf(template).images.length
      : mode === 'media'
        ? !!(
            content.fullMedia ||
            (content.videoPlaylist?.enabled && content.videoPlaylist.items.length)
          )
        : mode === 'exam'
          ? examReady(content)
          : !!content.title.trim();
}
