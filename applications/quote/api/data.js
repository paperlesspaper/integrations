import { displayDate, utcDayOfYear } from '../../_shared/display-time.js';

const quotes = [
  ['The secret of getting ahead is getting started.', 'Mark Twain'],
  ['Simplicity is the ultimate sophistication.', 'Leonardo da Vinci'],
  ['Well done is better than well said.', 'Benjamin Franklin'],
  ['Everything you can imagine is real.', 'Pablo Picasso'],
  ['Act as if what you do makes a difference. It does.', 'William James'],
  ['Quality is not an act, it is a habit.', 'Aristotle'],
  ['No great thing is created suddenly.', 'Epictetus'],
  ['Stay hungry, stay foolish.', 'Stewart Brand'],
  ['The only way out is through.', 'Robert Frost'],
  ['What we think, we become.', 'Buddha'],
  ['The future depends on what you do today.', 'Mahatma Gandhi'],
  ['Turn your wounds into wisdom.', 'Oprah Winfrey'],
  ['Energy and persistence conquer all things.', 'Benjamin Franklin'],
  ['Do one thing well.', 'David Hieatt'],
  ['A goal without a plan is just a wish.', 'Antoine de Saint-Exupery'],
  ['It always seems impossible until it is done.', 'Nelson Mandela'],
  ['Dreams are maps.', 'Unknown'],
  ['Small steps every day.', 'Unknown'],
  ['Make it work, make it right, make it fast.', 'Kent Beck'],
  ['Less, but better.', 'Dieter Rams'],
];

function normalizeIndex(value) {
  // Empty optional settings mean daily rotation; Number(null/"") would pin quote 0.
  const explicitIndex = typeof value === 'number' ||
    (typeof value === 'string' && value.trim() !== '');
  const number = explicitIndex ? Number(value) : NaN;
  if (Number.isFinite(number)) {
    return Math.abs(Math.floor(number)) % quotes.length;
  }

  return null;
}

export default async function handler({ query }) {
  const now = new Date();
  const day = displayDate(query.displayAt, now);
  const index = normalizeIndex(query.index);
  const [quote, author] = quotes[index ?? (utcDayOfYear(day) % quotes.length)];

  return {
    quote,
    author,
    fixed: index !== null,
    dayKey: day.toISOString().slice(0, 10),
    updatedAt: now.toISOString(),
  };
}
