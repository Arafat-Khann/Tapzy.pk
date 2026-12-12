"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import type { Product } from "@/lib/catalog";
import { SignalArcs } from "./icons";

export function Gallery({ images }: { images: Product["images"] }) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  return (
    <div className="gallery">
      <div className="frame">
        <div
          ref={track}
          className="gallery__track"
          tabIndex={images.length > 1 ? 0 : undefined}
          role={images.length > 1 ? "region" : undefined}
          aria-label={images.length > 1 ? "Product photos" : undefined}
          onScroll={(event) => setActive(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}
        >
          {images.map((image, index) => (
            <div key={image.src} className="gallery__slide">
              <Image src={image.src} alt={image.alt} fill preload={index === 0} sizes="(max-width: 900px) 92vw, 520px" />
            </div>
          ))}
        </div>
        <SignalArcs className="frame__arcs" />
      </div>
      {images.length > 1 && (
        <div className="gallery__thumbs">
          {images.map((image, index) => (
            <button
              key={image.src}
              type="button"
              aria-label={`Show photo ${index + 1} of ${images.length}`}
              aria-current={index === active}
              onClick={() => track.current?.scrollTo({ left: index * track.current.clientWidth, behavior: "smooth" })}
            >
              <Image src={image.src} alt="" fill sizes="64px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
