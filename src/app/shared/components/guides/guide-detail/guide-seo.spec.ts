import { placesToVisit, searchDescription, searchTitle } from './guide-detail.component';
import { GuideDetail } from '../../../models/guide.interface';

const act = (name: string) => ({ name } as any);
const guide = {
  destination: 'Tirupati, India',
  days: [
    { dayNo: 1, activities: [act('Sri Venkateswara Temple'), act('Lunch Break'), act('Kapila Theertham')] },
    { dayNo: 2, activities: [act('Sri Venkateswara Temple'), act('Talakona Waterfall'), act('ISKCON Tirupati')] },
  ],
  travelInfo: { places: [{ name: 'kapila theertham ', about: 'A waterfall and Shiva temple.' }] },
} as unknown as GuideDetail;

describe('guide SEO helpers', () => {
  it('lists each real place once with the day it first appears and its description', () => {
    expect(placesToVisit(guide)).toEqual([
      { name: 'Sri Venkateswara Temple', day: 1, about: undefined },
      { name: 'Kapila Theertham', day: 1, about: 'A waterfall and Shiva temple.' },
      { name: 'Talakona Waterfall', day: 2, about: undefined },
      { name: 'ISKCON Tirupati', day: 2, about: undefined },
    ]);
  });

  it('builds a title matching the itinerary and places-to-visit searches', () => {
    expect(searchTitle(guide)).toBe('Tirupati Itinerary for 2 Days: Places to Visit, Map & Budget');
  });

  it('keeps the description within 160 characters', () => {
    const d = searchDescription(guide);
    expect(d.startsWith('2-day Tirupati trip plan: Sri Venkateswara Temple, Kapila Theertham, Talakona Waterfall.')).toBe(true);
    expect(d.length).toBeLessThanOrEqual(160);
  });
});
