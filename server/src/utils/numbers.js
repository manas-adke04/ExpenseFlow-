/** Rounds a number to 2 decimal places (avoids 0.1 + 0.2 style artifacts). */
function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

module.exports = { round2 };
