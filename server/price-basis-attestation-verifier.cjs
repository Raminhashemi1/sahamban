'use strict';

const attestor = require('../price-basis-attestor-v1.js');
const productionTrustRegistry = require('../config/price-basis-trust-anchors.v1.json');

function historyMatchesRaw(history, raw) {
  // A missing history is recorded as DATA_UNAVAILABLE by the ledger. A
  // supplied history, however, must be the exact signed raw series.
  if (!Array.isArray(history) || history.length === 0) return true;
  if (!Array.isArray(raw) || history.length !== raw.length) return false;
  return history.every((row, index) =>
    row && row.date === raw[index]?.date && row.close === raw[index]?.close);
}

function createPriceBasisVerifier({ trustRegistry = productionTrustRegistry } = {}) {
  return async function verifyPriceBasis({
    marketDate, sourceId, universe, snapshots, capturedAt
  } = {}) {
    if (typeof marketDate !== 'string' || !/^\\d{8}$/.test(marketDate) ||
        typeof sourceId !== 'string' || !Array.isArray(universe) || !universe.length ||
        !Array.isArray(snapshots) || snapshots.length !== universe.length ||
        typeof capturedAt !== 'string') {
      return false;
    }

    const expected = new Set(universe);
    if (expected.size !== universe.length) return false;

    const seen = new Set();
    for (const snapshot of snapshots) {
      if (!snapshot || typeof snapshot.symbol !== 'string' ||
          !expected.has(snapshot.symbol) || seen.has(snapshot.symbol)) {
        return false;
      }
      seen.add(snapshot.symbol);

      if (!historyMatchesRaw(snapshot.history, snapshot.priceBasisSeries?.raw)) {
        return false;
      }

      const verifyQuote = attestor.createQuoteVerifier({
        trustRegistry,
        envelope: snapshot.priceBasisAttestation,
        now: capturedAt
      });
      if (verifyQuote(snapshot) !== true) return false;
    }

    return seen.size === expected.size;
  };
}

module.exports = Object.freeze({ createPriceBasisVerifier });
