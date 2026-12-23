"use client";

import { useEffect, useRef } from "react";
import { InstagramPost } from "../types/home";

export default function InstagramStrip({ posts }: { posts: InstagramPost[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  // Repeat the posts until one "set" is long enough to fill wide screens
  const setLength = Math.max(12, posts.length);
  const oneSet =
    posts.length > 0
      ? Array.from({ length: setLength }, (_, i) => posts[i % posts.length])
      : [];

  useEffect(() => {
    const container = containerRef.current;
    const track = trackRef.current;
    if (!container || !track) return;

    let frame = 0;
    let last = performance.now();
    let offset = 0;
    let visible = true;
    const speed = 40; // pixels per second

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(container);

    function tick(now: number) {
      const seconds = (now - last) / 1000;
      last = now;

      if (visible && container && track) {
        const setWidth = track.scrollWidth / 2;
        offset = (offset + speed * seconds) % setWidth;
        track.style.transform = `translateX(${-setWidth + offset}px)`;

        const half = container.clientWidth / 2;
        const centre = container.getBoundingClientRect().left + half;

        for (const item of Array.from(track.children) as HTMLElement[]) {
          const rect = item.getBoundingClientRect();
          const distance = Math.abs(rect.left + rect.width / 2 - centre);
          const closeness = Math.max(0, 1 - distance / half);
          item.style.transform = `scale(${0.7 + 0.5 * closeness})`;
        }
      }

      frame = requestAnimationFrame(tick);
    }

    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [posts.length]);

  if (posts.length === 0) return null;

  return (
    <section className="py-12">
      <h2 className="text-center text-3xl font-bold">Follow Us On Instagram</h2>

      <div ref={containerRef} className="mt-8 h-80 overflow-hidden">
        <div ref={trackRef} className="flex h-full w-max items-center">
          {[...oneSet, ...oneSet].map((post, i) => (
            <div key={i} className="mx-2 h-60 w-44 shrink-0">
              {post.image ? (
                <img
                  src={post.image}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full bg-gray-200" />
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}