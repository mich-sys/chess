// Netlify Serverless Function v2 for Online Monopoly Multiplayer Rooms, AI Seats, Trading & Chat.
// Uses @netlify/blobs with strong consistency so state propagates immediately across players & spectators.

import { getStore } from '@netlify/blobs';
import { createMemoryStore } from '../../src/server/mpCore.js';
import { handleMonoMpRequest } from '../../src/server/monoMpCore.js';

const fallbackStore = createMemoryStore();

function getRoomStore() {
  try {
    const blobStore = getStore({ name: 'atelier-monopoly-mp', consistency: 'strong' });
    return {
      async getJSON(key) {
        return await blobStore.get(key, { type: 'json' });
      },
      async setJSON(key, value) {
        await blobStore.setJSON(key, value);
      },
      async deleteKey(key) {
        await blobStore.delete(key);
      },
    };
  } catch {
    return fallbackStore;
  }
}

export default async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });
  }

  if (req.method !== 'POST') {
    return Response.json({ ok: false, error: 'Method Not Allowed' }, { status: 405 });
  }

  try {
    const body = await req.json();
    const store = getRoomStore();
    const result = await handleMonoMpRequest(store, body);
    return Response.json(result, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : 'Server error' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
};

export const config = {
  path: '/api/mp-monopoly',
};
