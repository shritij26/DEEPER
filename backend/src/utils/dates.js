const getUtcDateKey = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  return d.toISOString().slice(0, 10);
};

const getYesterdayUtcDateKey = (date = new Date()) => {
  const d = date instanceof Date ? new Date(date.getTime()) : new Date(date);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

const getStartOfUtcDay = (date = new Date()) => {
  const d = date instanceof Date ? new Date(date.getTime()) : new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

const getStartOfUtcWeek = (date = new Date()) => {
  const d = getStartOfUtcDay(date);
  const day = d.getUTCDay();
  const diff = (day + 6) % 7; // Monday start
  d.setUTCDate(d.getUTCDate() - diff);
  return d;
};

const hashDateKeyToSeed = (str) => {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

const seededShuffle = (items, seedString) => {
  const arr = [...items];
  let seed = hashDateKeyToSeed(seedString);
  const nextRand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

module.exports = {
  getUtcDateKey,
  getYesterdayUtcDateKey,
  getStartOfUtcDay,
  getStartOfUtcWeek,
  seededShuffle,
};

