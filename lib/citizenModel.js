'use strict';
/**
 * lib/citizenModel.js — which model voices a citizen (pipeline.124 / infrastructure.21; builder 2026-12-03: "we want to
 * use different models so we get varying perspectives"; the six picked 2026-12-04 from the writing trial).
 *
 * A citizen keeps one model: the pool model with the highest hash of (POPID, model) — rendezvous hashing, so taking a
 * model out of the pool moves only the citizens it held, and adding one takes an even share from the rest. The second-
 * highest is the citizen's fallback when their model fails. The pool lives in scripts/citizen-model-pool.json. Pure but
 * for the one file read.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const POOL_FILE = path.join(__dirname, '..', 'scripts', 'citizen-model-pool.json');
const DEFAULT_MODEL = 'deepseek/deepseek-v4.1-flash-1017';

// infrastructure.21 Task 12 (builder 2026-12-05: Mags "Stay in, on her own model"): `own` in the pool file names a
// citizen's own model; they speak on it whenever drawn, their pool pick second. Unreadable = no own models.
function loadOwn(file) {
  try {
    const own = JSON.parse(fs.readFileSync(file || POOL_FILE, 'utf8')).own;
    const out = {};
    if (own && typeof own === 'object') for (const [k, v] of Object.entries(own)) if (String(v || '').trim()) out[String(k).toUpperCase()] = String(v).trim();
    return out;
  } catch (e) { return {}; }
}

function loadPool(file) {
  try {
    const pool = JSON.parse(fs.readFileSync(file || POOL_FILE, 'utf8')).pool;
    const clean = Array.isArray(pool) ? pool.map((m) => String(m || '').trim()).filter(Boolean) : [];
    return clean.length ? [...new Set(clean)] : [DEFAULT_MODEL];
  } catch (e) { return [DEFAULT_MODEL]; }   // an unreadable pool file = every citizen on the default, as before the pool
}

const score = (popId, model) => crypto.createHash('sha256').update(String(popId).toUpperCase() + '|' + model).digest().readUInt32BE(0);

// modelsFor(popId, pool) -> [primary, fallback]; a one-model pool gives the one model twice.
function modelsFor(popId, pool, own) {
  const p = (pool && pool.length) ? pool : loadPool();
  const ranked = p.slice().sort((a, b) => score(popId, b) - score(popId, a) || (a < b ? -1 : 1));
  const mine = (own || (pool && pool.length ? {} : loadOwn()))[String(popId).toUpperCase()];
  if (mine) return [mine, ranked[0]];
  return [ranked[0], ranked[1] || ranked[0]];
}

module.exports = { POOL_FILE, DEFAULT_MODEL, loadPool, loadOwn, modelsFor };
