import assert from 'node:assert/strict'
import { after, mock, test } from 'node:test'
import { createRequestHandler } from 'react-router'

// Run after `pnpm build`. Render through the server entry without a listener,
// real provider credentials, or outbound requests.
Object.assign(process.env, {
  AUTH_CLIENTID: 'offline-test',
  AUTH_SECRET: 'offline-test',
  AUTH_CALLBACK: 'http://localhost/api/callback',
  FB_APIKEY: 'offline-test',
  FB_PROJECTID: 'offline-test',
  YT_API_KEY: 'offline-test',
  YT_CHANNEL_ID: 'offline-test',
})
const fetch = mock.method(globalThis, 'fetch', () =>
  assert.fail('SSR test must not call external services')
)
after(() => {
  assert.equal(fetch.mock.callCount(), 0)
})
const build = await import('../build/server/index.js')

async function readJsonLd(path, overrides = {}) {
  const routes = { ...build.routes }
  for (const [id, moduleOverrides] of Object.entries(overrides)) {
    routes[id] = {
      ...routes[id],
      module: { ...routes[id].module, ...moduleOverrides },
    }
  }
  const handleRequest = createRequestHandler({ ...build, routes }, 'test')
  const response = await handleRequest(new Request(`http://localhost${path}`))
  const html = await response.text()
  assert.equal(response.status, 200)
  const schemas = Array.from(
    html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs),
    ([, json]) => JSON.parse(json)
  )
  const graph = schemas.find((schema) => schema['@graph'])['@graph']
  const page = graph.find((schema) => schema['@type'] === 'WebPage')
  const breadcrumbs = schemas.find(
    (schema) => schema['@type'] === 'BreadcrumbList'
  )
  return { page, breadcrumbs: breadcrumbs.itemListElement }
}

test('renders the About route’s static schema and breadcrumbs on the server', async () => {
  const { page, breadcrumbs } = await readJsonLd('/about')
  assert.equal(page.name, 'About FE-Engineer')
  assert.deepEqual(page.about, { '@id': 'https://fe-engineer.com/#person' })
  assert.deepEqual(page.mainEntity, page.about)
  assert.deepEqual(breadcrumbs.map(({ name }) => name), ['Home', 'About'])
})

const videoRouteId = 'routes/videos.$video'
const videosRouteId = 'routes/videos'
const videoId = 'fixture1234'
const videoPath = `/videos/${videoId}`
const loadVideo = () => ({
  videoData: {
    items: [
      {
        id: videoId,
        snippet: { title: 'Fixture video', description: 'Fixture description' },
      },
    ],
  },
})

test('uses the deepest schema method with its handle and full video match', async () => {
  const originalHandle = build.routes[videoRouteId].module.handle
  const handle = {
    ...originalHandle,
    schema(match) {
      assert.equal(this, handle)
      assert.equal(match.handle, handle)
      assert.equal(match.params.video, videoId)
      assert.deepEqual(match.data, loadVideo())
      return originalHandle.schema(match)
    },
  }
  const { page, breadcrumbs } = await readJsonLd(videoPath, {
    [videosRouteId]: {
      handle: {
        ...build.routes[videosRouteId].module.handle,
        schema: { name: 'Parent' },
      },
    },
    [videoRouteId]: { loader: loadVideo, handle },
  })
  assert.equal(page.name, 'Fixture video | Video | FE-Engineer')
  assert.equal(page.description, 'Fixture description')
  assert.deepEqual(page.mainEntity, {
    '@id': `https://fe-engineer.com${videoPath}#video`,
  })
  assert.deepEqual(breadcrumbs.map(({ name }) => name), [
    'Home',
    'Videos',
    'Fixture video',
  ])
  assert.equal(breadcrumbs.at(-1).item, `https://fe-engineer.com${videoPath}`)
})

test('skips missing and falsey schema slots, but does not retry after calling a schema', async () => {
  const render = (handle) =>
    readJsonLd(videoPath, {
      [videosRouteId]: { handle: { schema: { name: 'Parent' } } },
      [videoRouteId]: { loader: loadVideo, handle },
    })

  for (const handle of [
    undefined,
    {},
    { schema: false },
    { schema: '' },
    { schema: 0 },
    { schema: null },
  ]) {
    const { page } = await render(handle)
    assert.equal(page.name, 'Parent')
  }

  const { page } = await render({ schema: () => null })
  assert.equal(page.name, 'FE-Engineer')
  assert.equal(page.mainEntity, undefined)
})
