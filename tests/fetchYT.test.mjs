// Run with Node 22.18+ (native TypeScript loading): node --test tests/fetchYT.test.mjs
import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { inspect } from 'node:util'
import dotenv from 'dotenv'

const key = 'fake-youtube-key-redaction-sentinel'
const channel = 'fake-channel-redaction-sentinel'
const upstreamMarker = 'fake-upstream-redaction-sentinel'
process.env.YT_API_KEY = key
process.env.YT_CHANNEL_ID = channel
const config = mock.method(dotenv, 'config', () => ({}))
const youtube = await import('../app/models/fetchYT.server.ts')
config.mock.restore()

const upload = (videoId) => ({ contentDetails: { upload: { videoId } } })
const activities = {
  items: [{ marker: upstreamMarker }, upload('first'), upload('second'), upload('third')],
}
const origin = 'https://youtube.googleapis.com/youtube/v3'
const operations = [
  [
    'getHPVideos',
    [],
    `activities?part=snippet%2CcontentDetails&channelId=${channel}&maxResults=10`,
  ],
  ['getRecentVideos', [7], `search?part=snippet&channelId=${channel}&maxResults=7&order=date&type=video`],
  ['getPlayLists', [], `playlists?part=contentDetails%2Csnippet&channelId=${channel}&maxResults=100`],
  ['getPlayListItems', ['fake-playlist'], 'playlistItems?part=snippet&maxResults=50&playlistId=fake-playlist'],
  ['getVideo', ['fake-video'], 'videos?part=snippet%2CcontentDetails%2Cstatistics&id=fake-video'],
  [
    'getAllVideos',
    [12, 'fake-page'],
    `search?part=snippet&channelId=${channel}&pageToken=fake-page&order=date&maxResults=12&type=video`,
  ],
  [
    'getChannelDetails',
    [],
    `channels?part=snippet%2CcontentDetails%2Cstatistics%2CbrandingSettings%2CtopicDetails&id=${channel}`,
  ],
]

function captureDiagnostics(t) {
  const calls = []
  for (const method of ['log', 'info', 'warn', 'error', 'debug']) {
    t.mock.method(console, method, (...args) => calls.push(args))
  }
  return calls
}

function assertSafeDiagnostics(calls, { operation, status }) {
  const output = inspect(calls)
  for (const forbidden of [key, channel, upstreamMarker, origin, '?', 'Authorization']) {
    assert.ok(!output.includes(forbidden), `diagnostics exposed request or upstream data: ${forbidden}`)
  }
  assert.ok(calls.flat().every((arg) => typeof arg === 'string' || typeof arg === 'number'))
  assert.match(output, new RegExp(`\\b${operation}\\b`))
  if (status === undefined) {
    assert.equal(calls.flat().some((arg) => typeof arg === 'number'), false)
  } else {
    assert.match(output, new RegExp(`\\b${status}\\b`))
  }
}

for (const [operation, args, request] of operations) {
  const url = `${origin}/${request}&key=${key}`
  const body = operation === 'getHPVideos' ? activities : { marker: upstreamMarker }
  const expected = operation === 'getHPVideos' ? [upload('first'), upload('second')] : body

  test(`${operation}: successful response logs only safe diagnostics`, async (t) => {
    const calls = captureDiagnostics(t)
    const fetch = t.mock.method(globalThis, 'fetch', async () =>
      new Response(JSON.stringify(body)),
    )

    assert.deepEqual(await youtube[operation](...args), expected)
    assert.deepEqual(fetch.mock.calls.map((call) => call.arguments), [[url]])
    assertSafeDiagnostics(calls, { operation, status: 200 })
  })

  test(`${operation}: HTTP failure does not log status text or response body`, async (t) => {
    const calls = captureDiagnostics(t)
    t.mock.method(globalThis, 'fetch', async () =>
      new Response(upstreamMarker, {
        status: 403,
        statusText: `${upstreamMarker}: ${url}`,
      }),
    )

    assert.equal(await youtube[operation](...args), null)
    assertSafeDiagnostics(calls, { operation, status: 403 })
    assert.match(inspect(calls), /\bfailed\b/)
  })

  test(`${operation}: rejected fetch does not log the raw exception`, async (t) => {
    const calls = captureDiagnostics(t)
    t.mock.method(globalThis, 'fetch', async () => {
      throw new Error(`${upstreamMarker}: ${url}; Authorization: ${key}`)
    })

    assert.equal(await youtube[operation](...args), null)
    assertSafeDiagnostics(calls, { operation })
    assert.match(inspect(calls), /\bfailed\b/)
  })
}

test('getVideo: malformed JSON returns null without logging upstream data', async (t) => {
  const calls = captureDiagnostics(t)
  t.mock.method(globalThis, 'fetch', async () => new Response(`${upstreamMarker} ${key}`))

  assert.equal(await youtube.getVideo('fake-video'), null)
  assertSafeDiagnostics(calls, { operation: 'getVideo', status: 200 })
  assert.match(inspect(calls), /\bfailed\b/)
})
