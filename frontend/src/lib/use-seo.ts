'use client';

import { useEffect } from 'react';
import { SITE_URL, TWITTER_HANDLE, DEFAULT_OG_IMAGE } from './seo';

function setMetaName(name: string, content: string) {
  let el = document.head.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.name = name;
    document.head.appendChild(el);
  }
  el.content = content;
}

function setMetaProperty(prop: string, content: string) {
  let el = document.head.querySelector(`meta[property="${prop}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('property', prop);
    document.head.appendChild(el);
  }
  el.content = content;
}

function setLink(rel: string, href: string) {
  let el = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
}

interface UseSeoOptions {
  title: string;
  description: string;
  path?: string;
  type?: 'website' | 'article';
  focusKeyphrase?: string;
  keywords?: string[];
  publishedTime?: string;
  ogImage?: string;
  noIndex?: boolean;
  noFollow?: boolean;
  breadcrumbs?: { name: string; url: string }[];
  locale?: string;
}

export function useSeo({
  title,
  description,
  path = '/',
  type = 'website',
  focusKeyphrase,
  keywords,
  publishedTime,
  ogImage = DEFAULT_OG_IMAGE,
  noIndex = false,
  noFollow = false,
  breadcrumbs,
  locale = 'en_GB',
}: UseSeoOptions) {
  useEffect(() => {
    const fullTitle = title.includes('NextRoof') ? title : `${title} · NextRoof`;
    document.title = fullTitle;

    setMetaName('description', description);

    if (focusKeyphrase || keywords) {
      const allKeywords = [focusKeyphrase, ...(keywords || [])].filter(Boolean).join(', ');
      if (allKeywords) setMetaName('keywords', allKeywords);
    }

    if (noIndex) setMetaName('robots', 'noindex' + (noFollow ? ', nofollow' : ''));
    else if (noFollow) setMetaName('robots', 'nofollow');

    setMetaProperty('og:title', fullTitle);
    setMetaProperty('og:description', description);
    setMetaProperty('og:url', SITE_URL + path);
    setMetaProperty('og:type', type);
    setMetaProperty('og:locale', locale);
    setMetaProperty('og:image', SITE_URL + ogImage);
    setMetaProperty('og:site_name', 'NextRoof');

    setMetaName('twitter:card', 'summary_large_image');
    setMetaName('twitter:title', fullTitle);
    setMetaName('twitter:description', description);
    setMetaName('twitter:image', SITE_URL + ogImage);
    setMetaName('twitter:site', TWITTER_HANDLE);
    setMetaName('twitter:creator', TWITTER_HANDLE);

    if (publishedTime && type === 'article') {
      setMetaProperty('article:published_time', publishedTime);
    }

    if (keywords?.length) {
      setMetaProperty('article:tag', keywords.join(','));
    }

    setLink('canonical', SITE_URL + path);

    if (breadcrumbs?.length) {
      const bc = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: breadcrumbs.map((item, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: item.name,
          item: SITE_URL + item.url,
        })),
      };
      let script = document.head.querySelector('script[type="application/ld+json"][data-breadcrumbs]');
      if (!script) {
        script = document.createElement('script');
        script.setAttribute('type', 'application/ld+json');
        script.setAttribute('data-breadcrumbs', '');
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify(bc);
    }
  }, [title, description, path, type, focusKeyphrase, keywords, publishedTime, ogImage, noIndex, noFollow, breadcrumbs, locale]);
}
