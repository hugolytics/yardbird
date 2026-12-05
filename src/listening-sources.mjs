import media from '../private-config/media.json' with {type:'json'};
export const listeningSources = media.listeningSources;

export function youtubeSource(value) {
  try {
    const url=new URL(value);
    if(url.protocol!=='https:')return;
    if(url.hostname==='www.youtube-nocookie.com' && /^\/embed\/[\w-]{11}$/.test(url.pathname))return url.href;
    const id=url.hostname==='www.youtube.com' && url.pathname==='/watch' && url.searchParams.get('v');
    if(id && /^[\w-]{11}$/.test(id))return 'https://www.youtube-nocookie.com/embed/'+id;
  } catch { /* No playable YouTube source. */ }
}
