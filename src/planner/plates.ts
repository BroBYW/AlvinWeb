import type { ProjectId } from '../data/profile'
import attendance from '../assets/atlas/attendance.webp'
import mindtrack from '../assets/atlas/mindtrack.webp'
import space from '../assets/atlas/space.webp'
import mural from '../assets/atlas/mural.webp'
import reviews from '../assets/atlas/reviews.webp'

/* One drawing for every project (tools/plates.mjs). They are illustrations, not screenshots. */
export const PLATES: Record<ProjectId, { src: string; alt: string }> = {
  attendance: {
    src: attendance,
    alt: 'Illustration: a town map. Staff pins stand inside a dashed circle, with a QR code beside it',
  },
  mindtrack: {
    src: mindtrack,
    alt: 'Illustration: a small boat on the way to a lighthouse, under seven moons, one for each day of the week',
  },
  'space-apps': {
    src: space,
    alt: 'Illustration: Saturn floating above a phone that lies on a table, held in the corners of a camera frame',
  },
  'sibu-mural': {
    src: mural,
    alt: 'Illustration: a faded hornbill mural on a brick wall turns bright inside a phone screen',
  },
  'fake-reviews': {
    src: reviews,
    alt: 'Illustration: the words “best product ever buy now” joined by lines of different weight, stamped “real?”',
  },
}
