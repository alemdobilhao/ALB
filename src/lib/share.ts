export type SharePlatform = 'copy' | 'whatsapp' | 'facebook' | 'x' | 'linkedin' | 'more';

export interface ShareData {
  title: string;
  text?: string;
  slug: string;
}

export function articleCanonicalUrl(slug: string): string {
  return `https://alemdobilhao.com/article/${slug}`;
}

export function shareUrl(platform: Exclude<SharePlatform, 'copy' | 'more'>, data: ShareData): string {
  const url = articleCanonicalUrl(data.slug);
  const title = data.title.trim();
  switch (platform) {
    case 'whatsapp':
      return `https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`;
    case 'facebook':
      return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
    case 'x':
      return `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`;
    case 'linkedin':
      return `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
  }
}

export async function copyArticleLink(slug: string): Promise<boolean> {
  const url = articleCanonicalUrl(slug);
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = url;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    textarea.remove();
    return copied;
  }
}

export async function shareArticle(platform: SharePlatform, data: ShareData): Promise<'copied' | 'opened' | 'shared' | 'cancelled' | 'failed'> {
  const url = articleCanonicalUrl(data.slug);
  if (platform === 'copy') {
    return (await copyArticleLink(data.slug)) ? 'copied' : 'failed';
  }
  if (platform === 'more') {
    if (navigator.share) {
      try {
        await navigator.share({ title: data.title, text: data.text || data.title, url });
        return 'shared';
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      }
    }
    return (await copyArticleLink(data.slug)) ? 'copied' : 'failed';
  }
  const opened = window.open(
    shareUrl(platform, data),
    '_blank',
    'noopener,noreferrer,width=680,height=720',
  );
  return opened ? 'opened' : 'failed';
}
