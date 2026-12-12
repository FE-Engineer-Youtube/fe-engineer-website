import dotenv from 'dotenv'

dotenv.config()

const api_key = process?.env?.YT_API_KEY || 'api-key'
const channel_id = process?.env?.YT_CHANNEL_ID || 'channel-id'

// this function takes activities data, finds upload type (videos), and returns the first two videos
const transformActivitiesData = (activities: any) => {
  let data: any = []
  activities?.items?.map((item: any) => {
    if (item?.contentDetails?.upload?.videoId && data.length < 2) {
      data.push(item)
    }
  })
  return data
}

export async function getHPVideos() {
  try {
    const url = `https://youtube.googleapis.com/youtube/v3/activities?part=snippet%2CcontentDetails&channelId=${channel_id}&maxResults=10&key=${api_key}`
    let res = await fetch(url)
    console.log('YouTube getHPVideos response', res?.status)
    if (!res || res.status !== 200) {
      throw new Error(res.statusText)
    }
    let data = await res.json()

    // transform to remove any activities that are not uploads
    const trimmedData = transformActivitiesData(data)
    return trimmedData
  } catch {
    console.log('YouTube getHPVideos failed')
    return null
  }
}

export async function getRecentVideos(number: number) {
  try {
    const url = `https://youtube.googleapis.com/youtube/v3/search?part=snippet&channelId=${channel_id}&maxResults=${number}&order=date&type=video&key=${api_key}`
    let res = await fetch(url)
    console.log('YouTube getRecentVideos response', res?.status)
    if (!res || res.status !== 200) {
      throw new Error(res.statusText)
    }
    let data = await res.json()
    return data
  } catch {
    console.log('YouTube getRecentVideos failed')
    return null
  }
}

export async function getPlayLists() {
  try {
    const url = `https://youtube.googleapis.com/youtube/v3/playlists?part=contentDetails%2Csnippet&channelId=${channel_id}&maxResults=100&key=${api_key}`
    let res = await fetch(url)
    console.log('YouTube getPlayLists response', res?.status)
    if (!res || res.status !== 200) {
      throw new Error(res.statusText)
    }
    let data = await res.json()
    return data
  } catch {
    console.log('YouTube getPlayLists failed')
    return null
  }
}

export async function getPlayListItems(playlistId: string) {
  try {
    const url = `https://youtube.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${playlistId}&key=${api_key}`
    let res = await fetch(url)
    console.log('YouTube getPlayListItems response', res?.status)
    if (!res || res.status !== 200) {
      throw new Error(res.statusText)
    }
    let data = await res.json()
    return data
  } catch {
    console.log('YouTube getPlayListItems failed')
    return null
  }
}

export async function getVideo(videoId: string) {
  try {
    const url = `https://youtube.googleapis.com/youtube/v3/videos?part=snippet%2CcontentDetails%2Cstatistics&id=${videoId}&key=${api_key}`
    let res = await fetch(url)
    console.log('YouTube getVideo response', res?.status)
    if (!res || res.status !== 200) {
      throw new Error(res.statusText)
    }
    let data = await res.json()
    return data
  } catch {
    console.log('YouTube getVideo failed')
    return null
  }
}

export async function getAllVideos(results: number, pageToken?: string | null) {
  try {
    const url = `https://youtube.googleapis.com/youtube/v3/search?part=snippet&channelId=${channel_id}&${
      pageToken ? `pageToken=${pageToken}&` : ''
    }order=date&maxResults=${results}&type=video&key=${api_key}`
    let res = await fetch(url)
    console.log('YouTube getAllVideos response', res?.status)
    if (!res || res.status !== 200) {
      throw new Error(res.statusText)
    }
    let data = await res.json()
    return data
  } catch {
    console.log('YouTube getAllVideos failed')
    return null
  }
}

export async function getChannelDetails() {
  try {
    const url = `https://youtube.googleapis.com/youtube/v3/channels?part=snippet%2CcontentDetails%2Cstatistics%2CbrandingSettings%2CtopicDetails&id=${channel_id}&key=${api_key}`
    let res = await fetch(url)
    console.log('YouTube getChannelDetails response', res?.status)
    if (!res || res.status !== 200) {
      throw new Error(res.statusText)
    }
    let data = await res.json()
    return data
  } catch {
    console.log('YouTube getChannelDetails failed')
    return null
  }
}
