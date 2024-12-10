/**
 * 
 * @param {Array<number>} arr 
 * @returns 
 */
const compressArray = (arr) => {
  if (!Array.isArray(arr) || arr.length === 0) return '';

  const validNumbers = arr.filter(num => Number.isInteger(num) && num > 0 && num < 100);

  if (validNumbers.length === 0) return '';

  const counts = new Array(100).fill(0);
  for (const num of validNumbers) {
    counts[num]++;
  }

  let result = [];
  let start = null;
  let end = null;

  for (let i = 1; i < 100; i++) {
    if (counts[i] > 0) {
      if (start === null) {
        start = end = i;
      } else if (i === end + 1) {
        end = i;
      } else {
        result.push(start === end ? `${start}` : `${start}-${end}`);
        start = end = i;
      }
    }
  }

  if (start !== null) {
    result.push(start === end ? `${start}` : `${start}-${end}`);
  }

  return result.join(',');
};

/**
 * 
 * @param {string} str 
 * @returns 
 */
const decompressArray = (str) => {
  if (typeof str !== 'string' || str.trim() === '') return [];

  const parts = str.split(',');
  const result = [];

  for (const part of parts) {
    if (part.includes('-')) {
      const [start, end] = part.split('-').map(Number);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start <= 0 || end >= 100 || start > end) {
        console.warn(`Invalid range: ${part}`);
        continue;
      }
      for (let i = start; i <= end; i++) {
        result.push(i);
      }
    } else {
      const num = Number(part);
      if (!Number.isInteger(num) || num <= 0 || num >= 100) {
        console.warn(`Invalid number: ${part}`);
        continue;
      }
      result.push(num);
    }
  }

  return result;
};

module.exports = { compressArray, decompressArray };